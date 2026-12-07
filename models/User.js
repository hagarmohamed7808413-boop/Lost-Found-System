// models/User.js
// Describes a person who uses the system.

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index: no two users share an email
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // password is NOT returned by queries unless requested
    },
    role: {
      type: String,
      enum: {
        values: ['user', 'admin', 'super_admin'],
        message: 'Role must be user, admin, or super_admin',
      },
      default: 'user',
    },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Runs before every save: hash the password if it is new or changed.
// (Validation runs BEFORE this, so the 6-character rule checks the plain text.)
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

// Compare a plain-text password (from login) with the stored hash.
userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Safety net: never include the password or __v when converting to JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);