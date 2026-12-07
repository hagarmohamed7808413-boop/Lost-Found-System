// helpers/helpers.js
// Small reusable pieces shared across the project.

const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

// An error that carries an HTTP status code.
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

// Sends a consistent success response.
const sendSuccess = (res, statusCode, message, data = {}) => {
  res.status(statusCode).json({ success: true, message, ...data });
};

// Generates a JWT token for a user.
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
};

// Returns true for admin and super_admin.
// Returns true for admin and super_admin.
const isAdmin = (user) => ['admin', 'super_admin'].includes(user.role);

// Escapes special regex characters so user input is treated as plain text.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads pagination parameters safely.
const getPagination = (query, defaultLimit = 10, maxLimit = 50) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);

  return { page, limit, skip: (page - 1) * limit };
};
// Absolute path of the folder where images are saved.
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

// Deletes an image file from the uploads folder.
// Accepts "uploads/abc.jpg" (as stored in the database) or just "abc.jpg".
// path.basename() strips any folder parts, so it can never delete outside uploads/.
// If the file is already gone, nothing happens.
const deleteImageFile = async (imagePath) => {
  if (!imagePath) return;
  const filePath = path.join(UPLOADS_DIR, path.basename(imagePath));
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not delete image:', error.message);
  }
};
module.exports = {
  AppError,
  sendSuccess,
  generateToken,
  isAdmin,
  escapeRegex,
  getPagination,
  UPLOADS_DIR,
  deleteImageFile,
};