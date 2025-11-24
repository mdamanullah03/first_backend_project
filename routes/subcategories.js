const express = require('express');
const Category = require('../models/category');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

/**
 * Create subcategory under a parent category (Admin only)
 * - parent category decides the module (project / inventory / product)
 * - subcategory = Category with parentId = parent._id
 *
 * POST /api/subcategories/:parentId
 */
router.post('/:parentId', verifyToken, checkRole('Admin'), async (req, res) => {
  try {
    const { parentId } = req.params;
    const { name, description, isActive, sortOrder } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }

    // find parent category
    const parent = await Category.findById(parentId);
    if (!parent) {
      return res.status(400).json({ message: 'Parent category not found' });
    }

    const subcategory = new Category({
      name,
      module: parent.module,          // inherit module from parent (project/inventory/...)
      parentId: parent._id,           // this makes it a subcategory
      description: description || '',
      isActive: isActive !== undefined ? isActive : true,
      sortOrder: sortOrder || 0,
    });

    await subcategory.save();

    res.status(201).json({
      message: 'Subcategory created',
      subcategory,
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error creating subcategory', error: error.message });
  }
});

/**
 * Get all subcategories of a parent
 *
 * GET /api/subcategories/:parentId
 */
router.get('/:parentId', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { parentId } = req.params;

    const subcategories = await Category.find({ parentId }).sort({
      sortOrder: 1,
      name: 1,
    });

    res.json(subcategories);
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error fetching subcategories', error: error.message });
  }
});

module.exports = router;