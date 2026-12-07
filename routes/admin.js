// routes/admin.js

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const {
  getUsers,
  getUserById,
  updateUserRole,
  deleteUser,
  getStats,
} = require('../controllers/adminController');

const router = express.Router();

// Every admin route requires login AND the admin or super_admin role.
router.use(protect, authorize('admin', 'super_admin'));

router.get('/stats', getStats);

router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.patch('/users/:id/role', authorize('super_admin'), updateUserRole);
router.delete('/users/:id', deleteUser);

module.exports = router;