// middleware/authMiddleware.js
// protect: only lets requests through if they carry a valid JWT.

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('../helpers/helpers');

const protect = async (req, res, next) => {
  // 1. Read the "Authorization: Bearer <token>" header
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Not authenticated. Please log in', 401);
  }
  const token = header.split(' ')[1];

  // 2. Verify the signature and expiry.
  // If it fails, jwt.verify throws JsonWebTokenError / TokenExpiredError,
  // which our errorHandler already turns into a 401.
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  // 3. The user may have been deleted after the token was issued
  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('The user for this token no longer exists', 401);
  }

  // 4. Make the user available to the next handlers
  req.user = user;
  next();
};

module.exports = { protect };