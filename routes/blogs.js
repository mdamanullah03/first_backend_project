const express = require('express');
const Blog = require('../models/Blog');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendAdminEmail } = require('../utils/email');

const router = express.Router();

// Create blog post (Admin, Manager)
router.post('/', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    let {
      title,
      slug,
      excerpt,
      content,
      imageUrl,
      tags,
      authorName,
      isPublished,
      publishedAt,
      sortOrder,
    } = req.body;

    if (!title || !content) {
      return res.status(400).json({ message: 'title and content are required' });
    }

    if (!slug && title) {
      slug = String(title)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }

    const blog = new Blog({
      title,
      slug,
      excerpt,
      content,
      imageUrl,
      tags: Array.isArray(tags) ? tags : [],
      authorName,
      isPublished: isPublished !== undefined ? !!isPublished : false,
      publishedAt: publishedAt ? new Date(publishedAt) : undefined,
      sortOrder: sortOrder != null ? Number(sortOrder) : 0,
    });

    await blog.save();

    try {
      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          `New blog created: ${blog.title}`,
          `Slug: ${blog.slug || ''}\nPublished: ${blog.isPublished ? 'Yes' : 'No'}`
        );
      }
    } catch (emailError) {
      console.error('Error sending blog creation email:', emailError.message);
    }

    res.status(201).json({ message: 'Blog created', blog });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Slug already exists', error: error.message });
    }

    res.status(500).json({ message: 'Error creating blog', error: error.message });
  }
});

// List all blogs (Admin, Manager, Support)
router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const blogs = await Blog.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json(blogs);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching blogs', error: error.message });
  }
});

// Public: list published blogs
router.get('/public', async (req, res) => {
  try {
    const now = new Date();

    const blogs = await Blog.find({
      isPublished: true,
      $or: [
        { publishedAt: { $lte: now } },
        { publishedAt: { $exists: false } },
        { publishedAt: null },
      ],
    })
      .sort({ sortOrder: 1, publishedAt: -1, createdAt: -1 })
      .select('-__v');

    res.json(blogs);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching public blogs', error: error.message });
  }
});

// Public: get single blog by slug
router.get('/public/:slug', async (req, res) => {
  try {
    const blog = await Blog.findOne({ slug: req.params.slug, isPublished: true });

    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    res.json(blog);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching blog', error: error.message });
  }
});

module.exports = router;
