const express = require('express');
const Category = require('../models/category');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

/**
 * Create Category or Subcategory  (Admin only)
 *
 * Works for:
 *  - module: 'project' | 'inventory' | 'product'
 *  - parentId == null  -> top-level category
 *  - parentId != null  -> subcategory of that parent
 */
router.post('/', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const { name, module, parentId, description, isActive, sortOrder } = req.body;

    if (!name || !module) {
      return res.status(400).json({ message: 'name and module are required' });
    }

    // If parentId is provided, ensure parent exists in same module
    let parent = null;
    if (parentId) {
      parent = await Category.findOne({ _id: parentId, module });
      if (!parent) {
        return res
          .status(400)
          .json({ message: 'Parent category not found in this module' });
      }
    }

    const category = new Category({
      name,
      module,                       // 'project' | 'inventory' | 'product'
      parentId: parentId || null,   // null = top-level
      description: description || '',
      isActive: isActive !== undefined ? isActive : true,
      sortOrder: sortOrder || 0,
    });

    await category.save();

    res.status(201).json({
      message: 'Category created',
      category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: 'Category name already exists',
        error: error.message,
      });
    }

    res
      .status(500)
      .json({ message: 'Error creating category', error: error.message });
  }
});

/**
 * Get Categories / Subcategories
 *
 * Query params:
 *  - module   (optional, but recommended) e.g. 'project' | 'inventory'
 *  - parentId (optional)
 *      - not set      -> all categories in module (both top + sub)
 *      - parentId=null (string) -> only top-level (parentId: null)
 *      - parentId=<id> -> only children of that parent
 */
router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { module, parentId } = req.query;
    const filter = {};

    if (module) {
      filter.module = module;
    }

    if (parentId === 'null') {
      filter.parentId = null;
    } else if (parentId) {
      filter.parentId = parentId;
    }

    const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 });
    res.json(categories);
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error fetching categories', error: error.message });
  }
});

// Get single category by ID
router.get('/:id', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json(category);
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error fetching category', error: error.message });
  }
});

// Update category (Admin only)
router.put('/:id', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const { name, description, isActive, sortOrder } = req.body;

    const updates = { name, description, isActive, sortOrder };
    Object.keys(updates).forEach(
      (key) => updates[key] === undefined && delete updates[key]
    );

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true }
    );

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json({ message: 'Category updated', category });
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error updating category', error: error.message });
  }
});

// Delete category (Admin only)
router.delete('/:id', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json({ message: 'Category deleted' });
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error deleting category', error: error.message });
  }
});

module.exports = router;