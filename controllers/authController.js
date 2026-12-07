// controllers/authController.js
// Register, login, and "who am I".

const User = require('../models/User');
const { AppError, sendSuccess, generateToken } = require('../helpers/helpers');

// Inputs must be real, non-empty strings. This also blocks "NoSQL injection"
// attempts such as {"email": {"$gt": ""}} being passed into a query.
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// POST /api/auth/register
const register = async (req, res) => {
  const { name, email, password } = req.body || {};

  if (![name, email, password].every(isNonEmptyString)) {
    throw new AppError('Name, email, and password are required', 400);
  }
  // bcrypt only uses the first 72 bytes of a password
  if (password.length > 72) {
    throw new AppError('Password cannot exceed 72 characters', 400);
  }

  // Only these three fields are used. A "role" sent by the client is ignored,
  // so everyone who registers starts as a normal "user".
  const user = await User.create({ name, email, password });
  const token = generateToken(user._id);

  sendSuccess(res, 201, 'Registered successfully', { token, user });
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    throw new AppError('Email and password are required', 400);
  }

  // The password field is hidden by default, so we ask for it explicitly.
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

  // Same message for "no such email" and "wrong password", so attackers
  // can't discover which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = generateToken(user._id);
  sendSuccess(res, 200, 'Logged in successfully', { token, user });
};

// GET /api/auth/me
const getMe = async (req, res) => {
  sendSuccess(res, 200, 'Current user fetched successfully', { user: req.user });
};

module.exports = { register, login, getMe };