const express = require('express');
const Banner = require('../models/Banner');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

router.post('/', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { title, subtitle, imageUrl, linkUrl, sortOrder, isActive, startDate, endDate } = req.body;

    if (!title || !imageUrl) {
      return res.status(400).json({ message: 'title and imageUrl are required' });
    }

    const banner = new Banner({
      title,
      subtitle,
      imageUrl,
      linkUrl,
      sortOrder: sortOrder != null ? Number(sortOrder) : 0,
      isActive: isActive !== undefined ? !!isActive : true,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    await banner.save();

    res.status(201).json({ message: 'Banner created', banner });
  } catch (error) {
    res.status(500).json({ message: 'Error creating banner', error: error.message });
  }
});

router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const banners = await Banner.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching banners', error: error.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const now = new Date();

    const banners = await Banner.find({
      isActive: true,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: null },
            { startDate: { $lte: now } },
          ],
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gte: now } },
          ],
        },
      ],
    })
      .sort({ sortOrder: 1, createdAt: -1 })
      .select('-__v');

    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching active banners', error: error.message });
  }
});

module.exports = router;
