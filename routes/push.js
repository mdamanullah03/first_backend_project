const express = require('express');
const PushSubscription = require('../models/PushSubscription');
const { verifyToken, checkRole } = require('../middleware/auth');
const { sendWebPushToUser } = require('../utils/push');

const router = express.Router();

// Save or update a push subscription for the current user
router.post(
  '/subscribe',
  verifyToken,
  checkRole('Admin', 'Manager', 'Support'),
  async (req, res) => {
    try {
      const { type, subscription, deviceToken, platform } = req.body || {};
      const userId = req.user && req.user.id;

      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      if (!type) {
        return res.status(400).json({ message: 'type is required (web or mobile)' });
      }

      if (type === 'web') {
        if (
          !subscription ||
          !subscription.endpoint ||
          !subscription.keys ||
          !subscription.keys.p256dh ||
          !subscription.keys.auth
        ) {
          return res.status(400).json({ message: 'Invalid web push subscription payload' });
        }

        const update = {
          user: userId,
          type: 'web',
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
          },
          deviceToken: null,
          platform: null,
        };

        const saved = await PushSubscription.findOneAndUpdate(
          { user: userId, type: 'web', endpoint: subscription.endpoint },
          update,
          { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.status(201).json({ message: 'Web push subscription saved', subscription: saved });
      }

      if (type === 'mobile') {
        if (!deviceToken) {
          return res.status(400).json({ message: 'deviceToken is required for mobile subscriptions' });
        }

        const update = {
          user: userId,
          type: 'mobile',
          deviceToken,
          platform: platform || null,
        };

        const saved = await PushSubscription.findOneAndUpdate(
          { user: userId, type: 'mobile', deviceToken },
          update,
          { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.status(201).json({ message: 'Mobile push subscription saved', subscription: saved });
      }

      return res.status(400).json({ message: 'Invalid subscription type' });
    } catch (error) {
      res.status(500).json({ message: 'Error saving push subscription', error: error.message });
    }
  }
);

// Simple test endpoint: send a push notification to the current user
router.post(
  '/test',
  verifyToken,
  checkRole('Admin', 'Manager', 'Support'),
  async (req, res) => {
    try {
      const userId = req.user && req.user.id;
      const { title, body } = req.body || {};

      await sendWebPushToUser(userId, {
        title: title || 'Test Notification',
        body: body || 'This is a test web push notification.',
      });

      res.json({ message: 'Test push sent (if subscription + VAPID configured).' });
    } catch (error) {
      res.status(500).json({ message: 'Error sending test push notification', error: error.message });
    }
  }
);

module.exports = router;
