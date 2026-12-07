// routes/claims.js

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const {
  createClaim,
  getMyClaims,
  getClaimById,
  getAllClaims,
  updateClaimStatus,
} = require('../controllers/claimController');

const router = express.Router();

router.use(protect); // every claim route needs a logged-in user

router.post('/', createClaim);

// '/my-claims' must come BEFORE '/:id', or "my-claims" would be read as an id.
router.get('/my-claims', getMyClaims);

router.get('/', authorize('admin', 'super_admin'), getAllClaims);
router.get('/:id', getClaimById);
router.patch('/:id/status', authorize('admin', 'super_admin'), updateClaimStatus);

module.exports = router;