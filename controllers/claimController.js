// controllers/claimController.js
// The logic behind every claim endpoint.

const Claim = require('../models/Claim');
const Item = require('../models/Item');
const { AppError, sendSuccess, isAdmin, getPagination } = require('../helpers/helpers');

const CLAIM_STATUSES = ['pending', 'approved', 'rejected'];

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// Adds the related item and claimant details to a claim query.
const withDetails = (query) =>
  query
    .populate('item', 'title type category location status image')
    .populate('claimant', 'name email');

// POST /api/claims   body: { "itemId": "...", "message": "..." }
const createClaim = async (req, res) => {
  const { itemId, message } = req.body || {};

  if (!isNonEmptyString(itemId) || !isNonEmptyString(message)) {
    throw new AppError('itemId and message are required', 400);
  }

  const item = await Item.findById(itemId.trim()); // invalid id -> CastError -> 400
  if (!item) throw new AppError('Item not found', 404);

  if (item.type !== 'found') {
    throw new AppError('Only found items can be claimed', 400);
  }
  if (item.user.toString() === req.user._id.toString()) {
    throw new AppError('You cannot claim your own item', 403);
  }
  if (item.status !== 'Open') {
    throw new AppError('This item is no longer available for claims', 409);
  }

  const duplicate = await Claim.findOne({
    item: item._id,
    claimant: req.user._id,
    status: 'pending',
  });
  if (duplicate) {
    throw new AppError('You already have a pending claim for this item', 409);
  }

  // The claimant always comes from the logged-in user, never from the body.
  const claim = await Claim.create({
    item: item._id,
    claimant: req.user._id,
    message,
  });
  await claim.populate('item', 'title type status');

  sendSuccess(res, 201, 'Claim submitted successfully', { claim });
};

// GET /api/claims/my-claims
const getMyClaims = async (req, res) => {
  const claims = await withDetails(
    Claim.find({ claimant: req.user._id }).sort({ createdAt: -1 })
  );

  sendSuccess(res, 200, 'Your claims fetched successfully', { count: claims.length, claims });
};

// GET /api/claims/:id   (the claimant or an admin)
const getClaimById = async (req, res) => {
  const claim = await withDetails(Claim.findById(req.params.id));
  if (!claim) throw new AppError('Claim not found', 404);

  const isClaimant = claim.claimant._id.toString() === req.user._id.toString();
  if (!isClaimant && !isAdmin(req.user)) {
    throw new AppError('You are not allowed to view this claim', 403);
  }

  sendSuccess(res, 200, 'Claim fetched successfully', { claim });
};

// GET /api/claims?status=pending&page=1&limit=10   (admin only)
const getAllClaims = async (req, res) => {
  const filter = {};

  if (req.query.status !== undefined) {
    const status = req.query.status;
    if (typeof status !== 'string' || !CLAIM_STATUSES.includes(status.trim().toLowerCase())) {
      throw new AppError(`Invalid status. Allowed values: ${CLAIM_STATUSES.join(', ')}`, 400);
    }
    filter.status = status.trim().toLowerCase();
  }

  const { page, limit, skip } = getPagination(req.query);

  const [claims, total] = await Promise.all([
    withDetails(Claim.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)),
    Claim.countDocuments(filter),
  ]);

  sendSuccess(res, 200, 'Claims fetched successfully', {
    count: claims.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    claims,
  });
};

// PATCH /api/claims/:id/status   body: { "status": "approved" | "rejected" }   (admin only)
const updateClaimStatus = async (req, res) => {
  const raw = (req.body || {}).status;
  const status = typeof raw === 'string' ? raw.trim().toLowerCase() : undefined;

  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError('Status must be either approved or rejected', 400);
  }

  const claim = await Claim.findById(req.params.id);
  if (!claim) throw new AppError('Claim not found', 404);

  if (claim.status !== 'pending') {
    throw new AppError(`This claim was already ${claim.status}`, 409);
  }
  if (claim.claimant.equals(req.user._id)) {
    throw new AppError('You cannot review your own claim', 403);
  }

  if (status === 'approved') {
    const item = await Item.findById(claim.item);
    if (!item) throw new AppError('The item for this claim no longer exists', 404);
    if (item.status !== 'Open') {
      throw new AppError('This item is no longer available', 409);
    }

    // 1. Mark the item as claimed
    item.status = 'Claimed';
    await item.save();

    // 2. Approve this claim
    claim.status = 'approved';
    await claim.save();

    // 3. The item has one new owner, so reject all other pending claims for it
    await Claim.updateMany(
      { item: item._id, status: 'pending', _id: { $ne: claim._id } },
      { status: 'rejected' }
    );
  } else {
    claim.status = 'rejected'; // the item stays Open for other claimants
    await claim.save();
  }

  const updated = await withDetails(Claim.findById(claim._id));
  sendSuccess(res, 200, `Claim ${status} successfully`, { claim: updated });
};

module.exports = { createClaim, getMyClaims, getClaimById, getAllClaims, updateClaimStatus };