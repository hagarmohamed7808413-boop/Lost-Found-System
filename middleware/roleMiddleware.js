// middleware/roleMiddleware.js
// authorize: only lets users with one of the listed roles through.
// Always use it AFTER protect, because it needs req.user.

const { AppError } = require('../helpers/helpers');

// Usage:  authorize('admin', 'super_admin')
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new AppError('Not authenticated. Please log in', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError('You do not have permission to perform this action', 403);
    }
    next();
  };
};

module.exports = { authorize };