// controllers/itemController.js
// The logic behind every item endpoint.

const Item = require('../models/Item');
const Claim = require('../models/Claim');
const {
  AppError,
  sendSuccess,
  isAdmin,
  escapeRegex,
  getPagination,
  deleteImageFile,
} = require('../helpers/helpers');
// a user sending "user", "status" or "_id" in the body to cheat).
const ALLOWED_FIELDS = ['title', 'description', 'category', 'type', 'location', 'date'];

const pickAllowedFields = (body) => {
  const picked = {};
  ALLOWED_FIELDS.forEach((field) => {
    if (body[field] !== undefined) picked[field] = body[field];
  });
  return picked;
};

// Loads an item and checks the current user may modify it.
// ---------- Search & filtering helpers ----------
const TYPES = ['lost', 'found'];
const STATUSES = ['Open', 'Claimed', 'Resolved'];

const readParam = (value, name) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new AppError(`Invalid value for "${name}"`, 400);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const matchOption = (value, options, name) => {
  const match = options.find((option) => option.toLowerCase() === value.toLowerCase());
  if (!match) {
    throw new AppError(`Invalid ${name}. Allowed values: ${options.join(', ')}`, 400);
  }
  return match;
};

const buildItemFilter = (query, baseFilter = {}) => {
  const filter = { ...baseFilter };

  const search = readParam(query.search, 'search');
  const category = readParam(query.category, 'category');
  const type = readParam(query.type, 'type');
  const location = readParam(query.location, 'location');
  const status = readParam(query.status, 'status');

  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
  if (location) filter.location = { $regex: escapeRegex(location), $options: 'i' };
  if (category) filter.category = matchOption(category, Item.CATEGORIES, 'category');
  if (type) filter.type = matchOption(type, TYPES, 'type');
  if (status) filter.status = matchOption(status, STATUSES, 'status');

  return filter;
};

const sendItemList = async (req, res, message, baseFilter = {}) => {
  const filter = buildItemFilter(req.query, baseFilter);
  const { page, limit, skip } = getPagination(req.query);

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('user', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  sendSuccess(res, 200, message, {
    count: items.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    items,
  });
};

// POST /api/items
const createItem = async (req, res) => {
  const data = pickAllowedFields(req.body || {});

  // Store the uploaded image path if an image was provided.
  if (req.file) {
    data.image = `uploads/${req.file.filename}`;
  }

  // The owner always comes from the logged-in user, never from the body.
  const item = await Item.create({ ...data, user: req.user._id });

  sendSuccess(res, 201, 'Item created successfully', { item });
};

// GET /api/items?search=&category=&type=&location=&status=&page=&limit=
const getItems = async (req, res) => {
  await sendItemList(req, res, 'Items fetched successfully');
};

// GET /api/items/my-items (supports the same filters)
const getMyItems = async (req, res) => {
  await sendItemList(req, res, 'Your items fetched successfully', {
    user: req.user._id,
  });
};

// GET /api/items/:id
const getItemById = async (req, res) => {
  const item = await Item.findById(req.params.id).populate('user', 'name');
  if (!item) throw new AppError('Item not found', 404);

  sendSuccess(res, 200, 'Item fetched successfully', { item });
};

// Loads an item and checks the current user may modify it.
const findItemForModification = async (itemId, user) => {
  const item = await Item.findById(itemId);

  if (!item) {
    throw new AppError('Item not found', 404);
  }

  if (item.user.toString() !== user._id.toString() && !isAdmin(user)) {
    throw new AppError('You are not allowed to modify this item', 403);
  }

  return item;
};

// PATCH /api/items/:id
const updateItem = async (req, res) => {
  const item = await findItemForModification(req.params.id, req.user);
  const data = req.body || {};
  const updates = pickAllowedFields(data);

  // Status rules: owners may only toggle Open/Resolved.
  // "Claimed" is set automatically when a claim is approved (Phase 9).
  if (data.status !== undefined) {
    if (!isAdmin(req.user) && !['Open', 'Resolved'].includes(data.status)) {
      throw new AppError('You can only set the status to Open or Resolved', 403);
    }
    updates.status = data.status;
  }

  // If a new image was uploaded, delete the old one and save the new path.
if (req.file) {
  await deleteImageFile(item.image);
  updates.image = `uploads/${req.file.filename}`;
}

if (Object.keys(updates).length === 0) {
  throw new AppError('No valid fields provided to update', 400);
}

  item.set(updates);
  await item.save(); // save() runs all schema validators
  sendSuccess(res, 200, 'Item updated successfully', { item });
};

// DELETE /api/items/:id
const deleteItem = async (req, res) => {
  const item = await findItemForModification(req.params.id, req.user);

    await Claim.deleteMany({ item: item._id }); // remove claims of this item

  // Delete the image file from disk before deleting the item.
  await deleteImageFile(item.image);

  await item.deleteOne();
  sendSuccess(res, 200, 'Item deleted successfully');
};

module.exports = { createItem, getItems, getMyItems, getItemById, updateItem, deleteItem };