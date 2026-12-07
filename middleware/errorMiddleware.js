// middleware/errorMiddleware.js
// Two middleware functions: one for unknown routes, one for all errors.

const { AppError } = require('../helpers/helpers');

// 404: runs only if no route matched the request.
const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// Central error handler. Express recognizes it by its FOUR parameters.
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors;

  // Invalid MongoDB ObjectId (e.g. /api/items/abc)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = err.kind === 'ObjectId' ? 'Invalid ID format' : `Invalid value for ${err.path}`;
  }

  // Mongoose validation error (required field missing, wrong enum, too short...)
  else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // MongoDB duplicate key (unique index violated)
  else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {}).join(', ');
    message = `Duplicate value: a record with this ${fields || 'value'} already exists`;
  }

  // JWT problems (used from Phase 6)
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired. Please log in again';
  }

  // Multer upload problems (used from Phase 10)
  else if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large. Maximum size is 2MB' : err.message;
  }

  // Malformed JSON in the request body
  else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  }

  // Unexpected bugs: log them, and don't leak details in production
  if (statusCode === 500) {
    console.error('Unexpected error:', err);
    if (process.env.NODE_ENV === 'production') {
      message = 'Internal server error';
    }
  }

  const response = { success: false, message };
  if (errors) response.errors = errors;
  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    response.stack = err.stack; // helpful while developing
  }

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };