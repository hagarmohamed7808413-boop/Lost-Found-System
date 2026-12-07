// middleware/uploadMiddleware.js
// Handles image uploads with Multer. Use it on routes as:
//     router.post('/', uploadItemImage, controller)
// After it runs: req.file is the saved image (or undefined if none was sent)
// and the text fields are available in req.body.

const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { AppError, UPLOADS_DIR, deleteImageFile } = require('../helpers/helpers');

// The uploads/ folder is ignored by Git, so a fresh clone won't have it.
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Allowed MIME types and the file extension we give each one.
const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, unique + ALLOWED_TYPES[file.mimetype]);
  },
});

// Check 1: reject files whose reported type is not allowed (before saving).
const fileFilter = (req, file, cb) => {
  if (!ALLOWED_TYPES[file.mimetype]) {
    return cb(new AppError('Only JPEG, PNG, or WebP images are allowed', 400));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 10 },
});

// Check 2: after saving, read the first bytes and confirm they match a real image.
const looksLikeImage = (b) => {
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng =
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
  const isWebp =
    b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  return isJpeg || isPng || isWebp;
};

const verifyImageContent = async (req, res, next) => {
  if (!req.file) return next(); // no image sent: that's fine, images are optional

  const handle = await fs.promises.open(req.file.path, 'r');
  const buffer = Buffer.alloc(12);
  try {
    await handle.read(buffer, 0, 12, 0);
  } finally {
    await handle.close();
  }

  if (!looksLikeImage(buffer)) {
    await deleteImageFile(req.file.filename); // don't keep the fake file
    throw new AppError('The uploaded file is not a valid JPEG, PNG, or WebP image', 400);
  }
  next();
};

// Express accepts an array of middleware, so routes can use this as one unit.
const uploadItemImage = [upload.single('image'), verifyImageContent];

module.exports = { uploadItemImage };