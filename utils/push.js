const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');
const User = require('../models/User');

let webPushConfigured = false;

function configureWebPush() {
  if (
    process.env.VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_SUBJECT
  ) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT,
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    webPushConfigured = true;
  } else {
    console.warn('Web Push not fully configured: missing VAPID env vars');
    webPushConfigured = false;
  }
}

configureWebPush();

function isWebPushConfigured() {
  return webPushConfigured;
}

async function sendWebPushToSubscriptions(subscriptions, payload) {
  if (!isWebPushConfigured()) {
    console.warn('Web Push not configured, cannot send notifications');
    return;
  }

  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return;
  }

  const data = JSON.stringify(payload || {});

  for (const sub of subscriptions) {
    try {
      if (!sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
        continue;
      }

      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
          },
        },
        data
      );
    } catch (err) {
      console.error('Error sending web push:', err.message);

      if (err.statusCode === 404 || err.statusCode === 410) {
        try {
          await sub.deleteOne();
        } catch (cleanupError) {
          console.error('Error cleaning up stale subscription:', cleanupError.message);
        }
      }
    }
  }
}

async function sendWebPushToUser(userId, payload) {
  if (!userId) {
    return;
  }

  const subs = await PushSubscription.find({ user: userId, type: 'web' });
  await sendWebPushToSubscriptions(subs, payload);
}

async function sendWebPushToAdmins(payload) {
  const admins = await User.find({ role: 'Admin', isActive: true });

  if (!admins.length) {
    return;
  }

  const adminIds = admins.map((u) => u._id);
  const subs = await PushSubscription.find({ user: { $in: adminIds }, type: 'web' });

  await sendWebPushToSubscriptions(subs, payload);
}

module.exports = {
  isWebPushConfigured,
  sendWebPushToUser,
  sendWebPushToAdmins,
};
