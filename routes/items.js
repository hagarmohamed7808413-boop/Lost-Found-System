// routes/items.js
// Maps URLs to controller functions.

const express = require('express');
const { protect } = require('../middleware/authMiddleware'); // replaces tempAuth
const { uploadItemImage } = require('../middleware/uploadMiddleware');
const {
  createItem,
  getItems,
  getMyItems,
  getItemById,
  updateItem,
  deleteItem,
} = require('../controllers/itemController');

const router = express.Router();

router.use(protect); // every item route needs a logged-in user
// IMPORTANT: '/my-items' must come BEFORE '/:id',
// otherwise Express would treat "my-items" as an id.
router.get('/my-items', getMyItems);

router.route('/').get(getItems).post(uploadItemImage, createItem);
router.route('/:id')
  .get(getItemById)
  .patch(uploadItemImage, updateItem)
  .delete(deleteItem);
module.exports = router;