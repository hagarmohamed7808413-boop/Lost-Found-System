// models/Claim.js
// A request by a user saying "this found item is mine".

const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Item is required'],
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claimant is required'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters'],
      maxlength: [500, 'Message cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected'],
        message: 'Status must be pending, approved, or rejected',
      },
      default: 'pending',
    },
  },
  { timestamps: true } // gives us createdAt (required by the spec) and updatedAt
);

// A user may have only ONE pending claim per item.
// "partial" means the rule only applies to documents whose status is "pending",
// so after a claim is rejected the user can claim the same item again.
claimSchema.index(
  { item: 1, claimant: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);

claimSchema.index({ claimant: 1 });
claimSchema.index({ status: 1 });

module.exports = mongoose.model('Claim', claimSchema);