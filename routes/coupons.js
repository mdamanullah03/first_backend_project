const express = require('express');
const Coupon = require('../models/Coupon');
const { verifyToken, checkRole } = require('../middleware/auth');

const router = express.Router();

router.post('/', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    let {
      code,
      description,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscountAmount,
      startDate,
      endDate,
      usageLimit,
      isActive,
    } = req.body;

    if (!code || !discountType || discountValue == null) {
      return res
        .status(400)
        .json({ message: 'code, discountType, and discountValue are required' });
    }

    discountType = String(discountType).toLowerCase();
    if (!['percentage', 'flat'].includes(discountType)) {
      return res
        .status(400)
        .json({ message: 'discountType must be percentage or flat' });
    }

    const coupon = new Coupon({
      code: code.trim(),
      description,
      discountType,
      discountValue: Number(discountValue),
      minOrderAmount: minOrderAmount != null ? Number(minOrderAmount) : undefined,
      maxDiscountAmount: maxDiscountAmount != null ? Number(maxDiscountAmount) : undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      usageLimit: usageLimit != null ? Number(usageLimit) : undefined,
      isActive: isActive !== undefined ? !!isActive : true,
    });

    await coupon.save();

    res.status(201).json({ message: 'Coupon created', coupon });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: 'Coupon code already exists', error: error.message });
    }

    res
      .status(500)
      .json({ message: 'Error creating coupon', error: error.message });
  }
});

router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    res
      .status(500)
      .json({ message: 'Error fetching coupons', error: error.message });
  }
});

router.post('/validate', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { code, orderTotal } = req.body;

    if (!code || orderTotal == null) {
      return res.status(400).json({ message: 'code and orderTotal are required' });
    }

    const normalizedCode = String(code).trim();
    const orderAmount = Number(orderTotal);

    if (!normalizedCode) {
      return res.status(400).json({ message: 'Invalid coupon code' });
    }

    if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
      return res.status(400).json({ message: 'Invalid order amount' });
    }

    const coupon = await Coupon.findOne({ code: normalizedCode });

    if (!coupon) {
      return res.status(400).json({ message: 'Coupon not found or invalid' });
    }

    const now = new Date();

    if (!coupon.isActive) {
      return res.status(400).json({ message: 'Coupon is inactive' });
    }

    if (coupon.startDate && now < coupon.startDate) {
      return res.status(400).json({ message: 'Coupon not yet active' });
    }

    if (coupon.endDate && now > coupon.endDate) {
      return res.status(400).json({ message: 'Coupon has expired' });
    }

    if (
      typeof coupon.usageLimit === 'number' &&
      coupon.usageLimit > 0 &&
      typeof coupon.usedCount === 'number' &&
      coupon.usedCount >= coupon.usageLimit
    ) {
      return res.status(400).json({ message: 'Coupon usage limit reached' });
    }

    if (
      typeof coupon.minOrderAmount === 'number' &&
      coupon.minOrderAmount > 0 &&
      orderAmount < coupon.minOrderAmount
    ) {
      return res.status(400).json({
        message: `Minimum order amount for this coupon is ${coupon.minOrderAmount}`,
      });
    }

    let discount = 0;

    if (coupon.discountType === 'percentage') {
      discount = (orderAmount * coupon.discountValue) / 100;
    } else if (coupon.discountType === 'flat') {
      discount = coupon.discountValue;
    }

    if (discount < 0) {
      discount = 0;
    }

    if (
      typeof coupon.maxDiscountAmount === 'number' &&
      coupon.maxDiscountAmount > 0 &&
      discount > coupon.maxDiscountAmount
    ) {
      discount = coupon.maxDiscountAmount;
    }

    if (discount > orderAmount) {
      discount = orderAmount;
    }

    const finalAmount = orderAmount - discount;

    return res.json({
      valid: true,
      message: 'Coupon applied',
      code: coupon.code,
      couponId: coupon._id,
      discount,
      orderTotal: orderAmount,
      finalAmount,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: 'Error validating coupon', error: error.message });
  }
});

module.exports = router;