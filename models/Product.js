const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountType: {
      type: String,
      enum: ['none', 'percentage', 'flat'],
      default: 'none',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    offerStart: {
      type: Date,
    },
    offerEnd: {
      type: Date,
    },
    offerDescription: {
      type: String,
      default: '',
      trim: true,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    variants: [
      {
        size: {
          type: String,
          trim: true,
        },
        color: {
          type: String,
          trim: true,
        },
        sku: {
          type: String,
          trim: true,
        },
        price: {
          type: Number,
          min: 0,
        },
        stock: {
          type: Number,
          default: 0,
          min: 0,
        },
        isActive: {
          type: Boolean,
          default: true,
        },
      },
    ],
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: false,
    },
    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.pre('save', function (next) {
  if (Array.isArray(this.variants) && this.variants.length > 0) {
    this.stock = this.variants.reduce((sum, variant) => {
      const variantStock = variant && typeof variant.stock === 'number' ? variant.stock : 0;
      return sum + variantStock;
    }, 0);
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
