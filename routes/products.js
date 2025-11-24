const express = require('express');
const Product = require('../models/Product');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

// Create product (Admin only)
router.post('/', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      stock,
      category,
      subcategory,
      isActive,
      variants,
      discountType,
      discountValue,
      offerStart,
      offerEnd,
      offerDescription,
    } = req.body;

    if (!name || price == null) {
      return res.status(400).json({ message: 'Name and price are required' });
    }

    let productVariants = Array.isArray(variants) ? variants : [];
    let productStock = stock;

    if (productVariants.length > 0) {
      productStock = productVariants.reduce((sum, variant) => {
        const variantStock = variant && typeof variant.stock === 'number' ? variant.stock : 0;
        return sum + variantStock;
      }, 0);
    }

    const product = new Product({
      name,
      description,
      price,
      discountType,
      discountValue,
      offerStart,
      offerEnd,
      offerDescription,
      stock: productStock,
      category,
      subcategory,
      isActive: isActive !== undefined ? isActive : true,
      variants: productVariants,
    });

    await product.save();

    res.status(201).json({ message: 'Product created', product });
  } catch (error) {
    res.status(500).json({ message: 'Error creating product', error: error.message });
  }
});

// Get all products (any authenticated role: Admin, Manager, Support)
router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const products = await Product.find().populate('category').populate('subcategory');
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products', error: error.message });
  }
});

router.get('/flash-sales', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const now = new Date();

    const products = await Product.find({
      isActive: true,
      discountType: { $in: ['percentage', 'flat'] },
    })
      .populate('category')
      .populate('subcategory');

    const flashSales = products
      .filter((product) => {
        const start = product.offerStart;
        const end = product.offerEnd;

        if (start && now < start) {
          return false;
        }

        if (end && now > end) {
          return false;
        }

        return true;
      })
      .map((product) => {
        const basePrice = typeof product.price === 'number' ? product.price : 0;
        let discountAmount = 0;

        if (product.discountType === 'percentage') {
          discountAmount = (basePrice * product.discountValue) / 100;
        } else if (product.discountType === 'flat') {
          discountAmount = product.discountValue;
        }

        if (discountAmount < 0) {
          discountAmount = 0;
        }

        if (discountAmount > basePrice) {
          discountAmount = basePrice;
        }

        const finalPrice = basePrice - discountAmount;

        return {
          _id: product._id,
          name: product.name,
          description: product.description,
          price: basePrice,
          discountType: product.discountType,
          discountValue: product.discountValue,
          offerStart: product.offerStart,
          offerEnd: product.offerEnd,
          offerDescription: product.offerDescription,
          finalPrice,
          isActive: product.isActive,
          category: product.category,
          subcategory: product.subcategory,
        };
      });

    res.json(flashSales);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching flash sales', error: error.message });
  }
});

router.get('/low-stock', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { threshold, includeInactive, limit } = req.query;

    let stockThreshold = Number(threshold);
    if (!Number.isFinite(stockThreshold) || stockThreshold < 0) {
      stockThreshold = 5;
    }

    const includeInactiveFlag = includeInactive === 'true';

    const query = {
      stock: { $lte: stockThreshold },
    };

    if (!includeInactiveFlag) {
      query.isActive = true;
    }

    let numericLimit = Number(limit);
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      numericLimit = 50;
    }

    const products = await Product.find(query)
      .sort({ stock: 1 })
      .limit(numericLimit)
      .populate('category')
      .populate('subcategory');

    const response = products.map((product) => ({
      _id: product._id,
      name: product.name,
      description: product.description,
      stock: product.stock,
      isActive: product.isActive,
      category: product.category,
      subcategory: product.subcategory,
    }));

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching low stock products', error: error.message });
  }
});

// Get single product by ID (any authenticated role)
router.get('/:id', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category').populate('subcategory');

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product', error: error.message });
  }
});

// Update product (Admin, Manager)
router.put('/:id', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      stock,
      category,
      subcategory,
      isActive,
      variants,
      discountType,
      discountValue,
      offerStart,
      offerEnd,
      offerDescription,
    } = req.body;

    const updates = {
      name,
      description,
      price,
      stock,
      category,
      subcategory,
      isActive,
      variants,
      discountType,
      discountValue,
      offerStart,
      offerEnd,
      offerDescription,
    };

    if (Array.isArray(variants) && variants.length > 0) {
      const totalVariantStock = variants.reduce((sum, variant) => {
        const variantStock = variant && typeof variant.stock === 'number' ? variant.stock : 0;
        return sum + variantStock;
      }, 0);
      updates.stock = totalVariantStock;
    }
    Object.keys(updates).forEach((key) => updates[key] === undefined && delete updates[key]);

    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ message: 'Product updated', product });
  } catch (error) {
    res.status(500).json({ message: 'Error updating product', error: error.message });
  }
});

// Delete product (Admin only)
router.delete('/:id', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
});

module.exports = router;
