const mongoose = require('mongoose');

const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    type: {
      type: String,
      enum: ['web', 'mobile'],
      required: true,
    },
    // Web Push fields
    endpoint: {
      type: String,
      trim: true,
    },
    keys: {
      p256dh: {
        type: String,
        trim: true,
      },
      auth: {
        type: String,
        trim: true,
      },
    },
    // Mobile push fields (FCM/device token) for future use
    deviceToken: {
      type: String,
      trim: true,
    },
    platform: {
      type: String,
      enum: ['android', 'ios', null],
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PushSubscription', pushSubscriptionSchema);
