const express = require('express');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

// Admin only
router.get('/admin', verifyToken, checkRole('Admin'), (req, res) => {
  res.json({
    message: 'Welcome Admin! You have full access.',
    user: req.user,
  });
});

// Manager or Admin
router.get('/manager', verifyToken, checkRole('Admin', 'Manager'), (req, res) => {
  res.json({
    message: 'Welcome Manager/Admin! You can manage resources.',
    user: req.user,
  });
});

// Support, Manager, or Admin (any authenticated support-level user)
router.get('/support', verifyToken, checkRole('Admin', 'Manager', 'Support'), (req, res) => {
  res.json({
    message: 'Welcome Support/Manager/Admin! You can handle support tasks.',
    user: req.user,
  });
});

// Any authenticated user (just checks token)
router.get('/me', verifyToken, (req, res) => {
  res.json({
    message: 'Authenticated user info',
    user: req.user,
  });
});

module.exports = router;
