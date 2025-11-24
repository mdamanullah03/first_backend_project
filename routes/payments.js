const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Order = require('../models/Order');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendEmail, sendAdminEmail } = require('../utils/email');
const { sendSms } = require('../utils/sms');
const logger = require('../utils/logger');

const router = express.Router();
logger.info('Razorpay key id loaded', { keyId: process.env.RAZORPAY_KEY_ID ? '[configured]' : '[missing]' });

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

router.post('/razorpay/order', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required' });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      logger.warn('Payment verification failed: order not found', { orderId });
      return res.status(404).json({ message: 'Order not found' });
    }

    if (!order.total || order.total <= 0) {
      return res.status(400).json({ message: 'Order total must be greater than zero' });
    }

    const amountInPaise = Math.round(order.total * 100);

    const options = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: order._id.toString(),
      notes: {
        customerEmail: order.customerEmail || '',
        customerName: order.customerName || '',
      },
    };

    const razorpayOrder = await razorpayInstance.orders.create(options);

    order.paymentProvider = 'Razorpay';
    order.paymentStatus = 'Pending';
    order.razorpayOrderId = razorpayOrder.id;
    await order.save();

    logger.info('Razorpay order created', {
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amountInPaise,
    });

    res.json({
      orderId: order._id,
      amount: amountInPaise,
      currency: 'INR',
      razorpayOrderId: razorpayOrder.id,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    logger.error('Error creating Razorpay order', { error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error creating Razorpay order', error: error.message });
  }
});

router.post('/razorpay/verify', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing payment verification fields' });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET);
    hmac.update(razorpay_order_id + '|' + razorpay_payment_id);
    const digest = hmac.digest('hex');

    if (digest !== razorpay_signature) {
      order.paymentStatus = 'Failed';
      order.razorpayOrderId = razorpay_order_id;
      order.razorpayPaymentId = razorpay_payment_id;
      order.razorpaySignature = razorpay_signature;
      await order.save();

      logger.warn('Invalid payment signature', {
        orderId,
        razorpay_order_id,
        razorpay_payment_id,
      });

      return res.status(400).json({ message: 'Invalid payment signature' });
    }

    order.paymentStatus = 'Paid';
    order.status = order.status === 'Pending' ? 'Confirmed' : order.status;
    order.razorpayOrderId = razorpay_order_id;
    order.razorpayPaymentId = razorpay_payment_id;
    order.razorpaySignature = razorpay_signature;
    await order.save();

    logger.info('Payment verified successfully', {
      orderId: order._id,
      razorpay_order_id,
      razorpay_payment_id,
    });

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Payment received for order ${order._id}`,
          `We have received your payment of ${order.total} for order ${order._id}.`
        );
      }

      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          `Payment verified for order ${order._id}`,
          `Order total: ${order.total}\nCustomer: ${order.customerName || 'N/A'}\nEmail: ${order.customerEmail || 'N/A'}`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Payment of ${order.total} received for order ${order._id}.`
        );
      }
    } catch (emailError) {
      logger.error('Error sending payment verification notification', {
        orderId: order._id,
        error: emailError.message,
      });
    }

    res.json({ message: 'Payment verified successfully', order });
  } catch (error) {
    logger.error('Error verifying payment', { error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error verifying payment', error: error.message });
  }
});

module.exports = router;
