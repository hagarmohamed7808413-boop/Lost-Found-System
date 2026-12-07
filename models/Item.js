// models/Item.js
// Describes a lost or found item report.

const mongoose = require('mongoose');

const CATEGORIES = [
  'Electronics',
  'Documents',
  'Wallets & Cards',
  'Keys',
  'Bags',
  'Clothing',
  'Accessories',
  'Other',
];

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: CATEGORIES,
        message: `Category must be one of: ${CATEGORIES.join(', ')}`,
      },
    },
    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: {
        values: ['lost', 'found'],
        message: 'Type must be either lost or found',
      },
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [150, 'Location cannot exceed 150 characters'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      validate: {
        validator: (value) => value <= new Date(),
        message: 'Date cannot be in the future',
      },
    },
    image: {
      type: String, // path of the uploaded file, e.g. "uploads/1700000000-keys.jpg"
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ['Open', 'Claimed', 'Resolved'],
        message: 'Status must be Open, Claimed, or Resolved',
      },
      default: 'Open',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // points to the User model
      required: [true, 'Item must belong to a user'],
    },
  },
  { timestamps: true }
);

// Indexes make the filters we'll build in Phase 8 fast.
itemSchema.index({ type: 1, status: 1, category: 1 });
itemSchema.index({ user: 1 });
itemSchema.index({ title: 1 });

const Item = mongoose.model('Item', itemSchema);

Item.CATEGORIES = CATEGORIES; // exported so other files can reuse the list

module.exports = Item;