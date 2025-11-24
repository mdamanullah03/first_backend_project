const express = require('express');
const Order = require('../models/Order');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendEmail, sendAdminEmail } = require('../utils/email');
const { sendSms } = require('../utils/sms');
const logger = require('../utils/logger');
const Razorpay = require('razorpay');

const router = express.Router();

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

router.post('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { customerName, customerEmail, customerPhone, items, notes, status } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order must have at least one item' });
    }

    const normalizedItems = items.map((item) => {
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);
      const discount = Number(item.discount || 0);
      const subtotal = Math.max(0, (price - discount) * quantity);

      return {
        product: item.product,
        variantSize: item.variantSize,
        variantColor: item.variantColor,
        quantity,
        price,
        discount,
        subtotal,
      };
    });

    const total = normalizedItems.reduce((sum, item) => sum + item.subtotal, 0);

    const order = new Order({
      customerName,
      customerPhone,
      customerEmail,
      status: status || 'Pending',
      items: normalizedItems,
      total,
      notes,
      createdBy: req.user && req.user.id,
    });

    await order.save();

    logger.info('Order created', {
      orderId: order._id,
      createdBy: req.user && req.user.id,
      total: order.total,
      status: order.status,
    });

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Your order ${order._id} has been created`,
          `Dear ${order.customerName || 'Customer'}, your order has been created with a total amount of ${order.total}.`
        );
      }

      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          `New order created: ${order._id}`,
          `Order total: ${order.total}\nCustomer: ${order.customerName || 'N/A'}\nEmail: ${order.customerEmail || 'N/A'}`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your order ${order._id} has been created. Total amount: ${order.total}.`
        );
      }
    } catch (emailError) {
      console.error('Error sending order creation email:', emailError.message);
    }

    res.status(201).json({ message: 'Order created', order });
  } catch (error) {
    logger.error('Error creating order', { error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error creating order', error: error.message });
  }
});

router.get('/', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate('items.product');

    logger.info('Orders fetched', { count: orders.length, filter });

    res.json(orders);
  } catch (error) {
    logger.error('Error fetching orders', { error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error fetching orders', error: error.message });
  }
});

router.get('/analytics/sales', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { from, to, groupBy } = req.query;

    const match = {
      status: { $ne: 'Cancelled' },
    };

    if (from || to) {
      const createdAt = {};

      if (from) {
        const fromDate = new Date(from);
        if (!Number.isNaN(fromDate.getTime())) {
          createdAt.$gte = fromDate;
        }
      }

      if (to) {
        const toDate = new Date(to);
        if (!Number.isNaN(toDate.getTime())) {
          createdAt.$lte = toDate;
        }
      }

      if (Object.keys(createdAt).length > 0) {
        match.createdAt = createdAt;
      }
    }

    let groupIdExpression;

    if (groupBy === 'month') {
      groupIdExpression = {
        $dateToString: { format: '%Y-%m', date: '$createdAt' },
      };
    } else if (groupBy === 'week') {
      groupIdExpression = {
        $concat: [
          { $toString: { $isoWeekYear: '$createdAt' } },
          '-W',
          { $toString: { $isoWeek: '$createdAt' } },
        ],
      };
    } else {
      groupIdExpression = {
        $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
      };
    }

    const results = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: groupIdExpression,
          totalSales: { $sum: '$total' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const response = results.map((item) => ({
      date: item._id,
      totalSales: item.totalSales,
      orderCount: item.orderCount,
    }));

    logger.info('Sales analytics fetched', { groupBy, from, to, buckets: response.length });

    res.json(response);
  } catch (error) {
    logger.error('Error fetching sales analytics', { error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error fetching sales analytics', error: error.message });
  }
});

router.get(
  '/analytics/best-selling-products',
  verifyToken,
  checkRole('Admin', 'Manager', 'Support'),
  async (req, res) => {
    try {
      const { from, to, limit, sortBy } = req.query;

      const match = {
        status: { $ne: 'Cancelled' },
      };

      if (from || to) {
        const createdAt = {};

        if (from) {
          const fromDate = new Date(from);
          if (!Number.isNaN(fromDate.getTime())) {
            createdAt.$gte = fromDate;
          }
        }

        if (to) {
          const toDate = new Date(to);
          if (!Number.isNaN(toDate.getTime())) {
            createdAt.$lte = toDate;
          }
        }

        if (Object.keys(createdAt).length > 0) {
          match.createdAt = createdAt;
        }
      }

      const numericLimit = Number(limit) > 0 ? Number(limit) : 10;
      const sortByField = sortBy === 'revenue' ? 'totalRevenue' : 'totalQuantity';

      const results = await Order.aggregate([
        { $match: match },
        { $unwind: '$items' },
        {
          $match: {
            'items.product': { $ne: null },
            'items.quantity': { $gt: 0 },
            'items.subtotal': { $gt: 0 },
          },
        },
        {
          $group: {
            _id: '$items.product',
            totalQuantity: { $sum: '$items.quantity' },
            totalRevenue: { $sum: '$items.subtotal' },
            orderCount: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'products',
            localField: '_id',
            foreignField: '_id',
            as: 'product',
          },
        },
        {
          $unwind: {
            path: '$product',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            _id: 0,
            productId: '$_id',
            productName: '$product.name',
            totalQuantity: 1,
            totalRevenue: 1,
            orderCount: 1,
          },
        },
        { $sort: { [sortByField]: -1 } },
        { $limit: numericLimit },
      ]);

      logger.info('Best-selling products fetched', { from, to, limit: numericLimit, sortBy: sortByField, count: results.length });

      res.json(results);
    } catch (error) {
      logger.error('Error fetching best-selling products', { error: error.message, stack: error.stack });
      res.status(500).json({ message: 'Error fetching best-selling products', error: error.message });
    }
  }
);

router.get('/:id', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('items.product');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    logger.info('Order fetched', { orderId: req.params.id });

    res.json(order);
  } catch (error) {
    logger.error('Error fetching order', { orderId: req.params.id, error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error fetching order', error: error.message });
  }
});

router.get('/:id/invoice', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('items.product');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const items = order.items.map((item) => ({
      productId: item.product && item.product._id ? item.product._id : item.product,
      productName: item.product && item.product.name ? item.product.name : undefined,
      variantSize: item.variantSize,
      variantColor: item.variantColor,
      quantity: item.quantity,
      price: item.price,
      discount: item.discount,
      subtotal: item.subtotal,
    }));

    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);

    const invoice = {
      invoiceNumber: `INV-${order._id.toString().slice(-6)}`,
      orderId: order._id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      status: order.status,
      createdAt: order.createdAt,
      notes: order.notes,
      items,
      subtotal,
      total: order.total,
      returnStatus: order.returnStatus,
      refundAmount: order.refundAmount,
    };

    logger.info('Invoice generated', { orderId: req.params.id, invoiceNumber: invoice.invoiceNumber });

    res.json(invoice);
  } catch (error) {
    logger.error('Error generating invoice', { orderId: req.params.id, error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error generating invoice', error: error.message });
  }
});

router.patch('/:id/status', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Your order ${order._id} status has been updated`,
          `The status of your order is now: ${order.status}.`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your order ${order._id} status has been updated to: ${order.status}.`
        );
      }
    } catch (emailError) {
      logger.error('Error sending order status notification', { orderId: order._id, error: emailError.message });
    }

    logger.info('Order status updated', { orderId: order._id, status: order.status });

    res.json({ message: 'Order status updated', order });
  } catch (error) {
    logger.error('Error updating order status', { orderId: req.params.id, error: error.message, stack: error.stack });
    res.status(500).json({ message: 'Error updating order status', error: error.message });
  }
});

router.post('/:id/return-request', verifyToken, checkRole('Admin', 'Manager', 'Support'), async (req, res) => {
  try {
    const { reason, refundAmount } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.returnStatus && order.returnStatus !== 'None' && order.returnStatus !== 'Rejected') {
      return res.status(400).json({ message: 'Return already in progress or completed for this order' });
    }

    order.returnStatus = 'Requested';
    order.returnReason = reason || order.returnReason;
    order.returnRequestedAt = new Date();

    if (typeof refundAmount === 'number') {
      if (refundAmount < 0 || refundAmount > order.total) {
        return res.status(400).json({ message: 'Refund amount must be between 0 and order total' });
      }
      order.refundAmount = refundAmount;
    }

    await order.save();

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Return requested for order ${order._id}`,
          `Your return request has been received. Reason: ${order.returnReason || 'Not specified'}.`
        );
      }

      if (process.env.ADMIN_EMAIL) {
        await sendAdminEmail(
          `Return requested for order ${order._id}`,
          `Refund amount requested: ${order.refundAmount != null ? order.refundAmount : 'N/A'}\nReason: ${order.returnReason || 'Not specified'}`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your return request for order ${order._id} has been received.`
        );
      }
    } catch (emailError) {
      console.error('Error sending return request email:', emailError.message);
    }

    res.json({ message: 'Return requested', order });
  } catch (error) {
    res.status(500).json({ message: 'Error requesting return', error: error.message });
  }
});

router.patch('/:id/return-approve', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { refundAmount, notes } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.returnStatus !== 'Requested') {
      return res.status(400).json({ message: 'Return can only be approved when status is Requested' });
    }

    let amount = typeof refundAmount === 'number' ? refundAmount : order.refundAmount || order.total;

    if (amount < 0 || amount > order.total) {
      return res.status(400).json({ message: 'Refund amount must be between 0 and order total' });
    }

    order.returnStatus = 'Approved';
    order.returnApprovedAt = new Date();
    order.refundAmount = amount;

    if (notes) {
      order.refundNotes = notes;
    }

    await order.save();

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Return approved for order ${order._id}`,
          `Your return request has been approved. Refund amount: ${order.refundAmount}.`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your return request for order ${order._id} has been approved. Refund amount: ${order.refundAmount}.`
        );
      }
    } catch (emailError) {
      console.error('Error sending return approval email:', emailError.message);
    }

    res.json({ message: 'Return approved', order });
  } catch (error) {
    res.status(500).json({ message: 'Error approving return', error: error.message });
  }
});

router.patch('/:id/return-reject', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { notes } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.returnStatus !== 'Requested') {
      return res.status(400).json({ message: 'Return can only be rejected when status is Requested' });
    }

    order.returnStatus = 'Rejected';
    order.refundAmount = 0;

    if (notes) {
      order.refundNotes = notes;
    }

    await order.save();

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Return rejected for order ${order._id}`,
          `Your return request has been rejected. Notes: ${order.refundNotes || 'Not specified'}.`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your return request for order ${order._id} has been rejected.`
        );
      }
    } catch (emailError) {
      console.error('Error sending return rejection email:', emailError.message);
    }

    res.json({ message: 'Return request rejected', order });
  } catch (error) {
    res.status(500).json({ message: 'Error rejecting return', error: error.message });
  }
});

router.patch('/:id/refund', verifyToken, checkRole('Admin', 'Manager'), async (req, res) => {
  try {
    const { refundAmount, notes } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.returnStatus !== 'Approved') {
      return res.status(400).json({ message: 'Refund can only be processed when return is Approved' });
    }

    let amount = typeof refundAmount === 'number' ? refundAmount : order.refundAmount || order.total;

    if (amount < 0 || amount > order.total) {
      return res.status(400).json({ message: 'Refund amount must be between 0 and order total' });
    }

    if (
      order.paymentProvider === 'Razorpay' &&
      order.paymentStatus === 'Paid' &&
      order.razorpayPaymentId
    ) {
      const amountInPaise = Math.round(amount * 100);

      try {
        await razorpayInstance.payments.refund(order.razorpayPaymentId, { amount: amountInPaise });
        order.paymentStatus = 'Refunded';
      } catch (err) {
        return res.status(500).json({
          message: 'Error processing Razorpay refund',
          error: err.message,
        });
      }
    }

    order.returnStatus = 'Refunded';
    order.refundAmount = amount;
    order.refundProcessedAt = new Date();

    if (notes) {
      order.refundNotes = notes;
    }

    await order.save();

    try {
      if (order.customerEmail) {
        await sendEmail(
          order.customerEmail,
          `Refund processed for order ${order._id}`,
          `Your refund has been processed. Amount: ${order.refundAmount}.`
        );
      }

      if (order.customerPhone) {
        await sendSms(
          order.customerPhone,
          `Your refund for order ${order._id} has been processed. Amount: ${order.refundAmount}.`
        );
      }
    } catch (emailError) {
      console.error('Error sending refund email:', emailError.message);
    }

    res.json({ message: 'Refund processed', order });
  } catch (error) {
    res.status(500).json({ message: 'Error processing refund', error: error.message });
  }
});

module.exports = router;
