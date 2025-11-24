const express = require('express');
const Testimonial = require('../models/Testimonial');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendAdminEmail } = require('../utils/email');

const router = express.Router();

// Create testimonial (Admin, Manager, Support)
router.post('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { customerName, title, message, rating, imageUrl, sortOrder, isPublished } = req.body;

    if (!customerName || !message) {
      return res.status(400).json({ message: 'customerName and message are required' });
    }

    const testimonial = new Testimonial({
      customerName,
      title,
      message,
      rating: typeof rating === 'number' ? rating : undefined,
      imageUrl,
      sortOrder: sortOrder != null ? Number(sortOrder) : 0,
      isPublished: isPublished !== undefined ? !!isPublished : true,
    });

    await testimonial.save();

    try {
      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          'New testimonial created',
          `Customer: ${testimonial.customerName}\nTitle: ${testimonial.title || ''}`
        );
      }
    } catch (emailError) {
      console.error('Error sending testimonial creation email:', emailError.message);
    }

    res.status(201).json({ message: 'Testimonial created', testimonial });
  } catch (error) {
    res.status(500).json({ message: 'Error creating testimonial', error: error.message });
  }
});

// List all testimonials (Admin, Manager, Support)
router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const testimonials = await Testimonial.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json(testimonials);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching testimonials', error: error.message });
  }
});

// Public: list published testimonials
router.get('/public', async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ isPublished: true })
      .sort({ sortOrder: 1, createdAt: -1 })
      .select('-__v');

    res.json(testimonials);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching public testimonials', error: error.message });
  }
});

module.exports = router;
