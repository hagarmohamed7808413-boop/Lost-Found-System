// controllers/adminController.js
// The logic behind the admin endpoints.

const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const {
  AppError,
  sendSuccess,
  escapeRegex,
  getPagination,
  deleteImageFile,
} = require('../helpers/helpers');

const ROLES = ['user', 'admin', 'super_admin'];

// Returns a trimmed string query value, or undefined if missing/empty.
// Rejects arrays and objects (e.g. ?role=a&role=b).
const readParam = (value, name) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new AppError(`Invalid value for "${name}"`, 400);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

// Counts documents grouped by a field, and fills in 0 for missing values.
// Example: countBy(Item, 'type', ['lost','found']) -> { lost: 4, found: 6 }
const countBy = async (Model, field, values) => {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  const result = {};
  values.forEach((value) => {
    result[value] = 0;
  });
  rows.forEach((row) => {
    result[row._id] = row.count;
  });
  return result;
};

const sumValues = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);

// GET /api/admin/users?search=&role=&page=&limit=
const getUsers = async (req, res) => {
  const filter = {};

  const search = readParam(req.query.search, 'search');
  const role = readParam(req.query.role, 'role');

  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if (role) {
    if (!ROLES.includes(role.toLowerCase())) {
      throw new AppError(`Invalid role. Allowed values: ${ROLES.join(', ')}`, 400);
    }
    filter.role = role.toLowerCase();
  }

  const { page, limit, skip } = getPagination(req.query);

  // Passwords are never returned: the field is select:false in the model.
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  sendSuccess(res, 200, 'Users fetched successfully', {
    count: users.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    users,
  });
};

// GET /api/admin/users/:id
const getUserById = async (req, res) => {
  const user = await User.findById(req.params.id); // invalid id -> CastError -> 400
  if (!user) throw new AppError('User not found', 404);

  const [itemsCount, claimsCount] = await Promise.all([
    Item.countDocuments({ user: user._id }),
    Claim.countDocuments({ claimant: user._id }),
  ]);

  sendSuccess(res, 200, 'User fetched successfully', { user, itemsCount, claimsCount });
};

// PATCH /api/admin/users/:id/role   body: { "role": "admin" | "user" }   (super admin only)
const updateUserRole = async (req, res) => {
  const raw = (req.body || {}).role;
  const role = typeof raw === 'string' ? raw.trim().toLowerCase() : undefined;

  if (role === 'super_admin') {
    throw new AppError(
      'Role must be either user or admin. A super admin is created with the create-super-admin script',
      400
    );
  }
  if (!['user', 'admin'].includes(role)) {
    throw new AppError('Role must be either user or admin', 400);
  }

  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found', 404);

  if (target._id.equals(req.user._id)) {
    throw new AppError('You cannot change your own role', 403);
  }
  if (target.role === 'super_admin') {
    throw new AppError('The role of a super admin cannot be changed', 403);
  }
  if (target.role === role) {
    throw new AppError(`This user is already ${role}`, 409);
  }

  const user = await User.findByIdAndUpdate(
    target._id,
    { role },
    { new: true, runValidators: true }
  );

  sendSuccess(res, 200, `User role changed to ${role}`, { user });
};

// DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found', 404);

  if (target._id.equals(req.user._id)) {
    throw new AppError('You cannot delete your own account here', 403);
  }
  if (target.role === 'super_admin') {
    throw new AppError('A super admin account cannot be deleted', 403);
  }
  if (target.role === 'admin' && req.user.role !== 'super_admin') {
    throw new AppError('Only a super admin can delete an admin', 403);
  }

  // 1. Items this user had won through an approved claim become available again.
  const wonClaims = await Claim.find({ claimant: target._id, status: 'approved' }).select('item');
  await Item.updateMany(
    { _id: { $in: wonClaims.map((claim) => claim.item) }, status: 'Claimed' },
    { status: 'Open' }
  );

  // 2. Delete the user's own items, together with every claim on them
  //    and every claim the user submitted.
  const items = await Item.find({ user: target._id }).select('_id image');
  const itemIds = items.map((item) => item._id);

  const claimsResult = await Claim.deleteMany({
    $or: [{ item: { $in: itemIds } }, { claimant: target._id }],
  });
  await Item.deleteMany({ _id: { $in: itemIds } });
  await Promise.all(items.map((item) => deleteImageFile(item.image)));

  // 3. Finally delete the user.
  await target.deleteOne();

  sendSuccess(res, 200, 'User deleted successfully', {
    deleted: { items: items.length, claims: claimsResult.deletedCount },
  });
};

// GET /api/admin/stats
const getStats = async (req, res) => {
  const [roles, types, itemStatuses, claimStatuses] = await Promise.all([
    countBy(User, 'role', ROLES),
    countBy(Item, 'type', ['lost', 'found']),
    countBy(Item, 'status', ['Open', 'Claimed', 'Resolved']),
    countBy(Claim, 'status', ['pending', 'approved', 'rejected']),
  ]);

  sendSuccess(res, 200, 'Statistics fetched successfully', {
    stats: {
      users: { total: sumValues(roles), byRole: roles },
      items: { total: sumValues(types), byType: types, byStatus: itemStatuses },
      claims: { total: sumValues(claimStatuses), byStatus: claimStatuses },
    },
  });
};

module.exports = { getUsers, getUserById, updateUserRole, deleteUser, getStats };