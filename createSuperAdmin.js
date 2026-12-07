// createSuperAdmin.js
// Run once to create the first Super Admin (or promote an existing user).
// Usage:  npm run create-super-admin

const mongoose = require('mongoose');
const User = require('./models/User');

const run = async () => {
  const { SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD } = process.env;

  if (!SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD) {
    throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in your .env file');
  }

  await mongoose.connect(process.env.MONGO_URI);

  let user = await User.findOne({ email: SUPER_ADMIN_EMAIL.toLowerCase() });

  if (user) {
    user.role = 'super_admin';
    await user.save();
    console.log(`Existing user promoted to super_admin: ${user.email}`);
  } else {
    user = await User.create({
      name: SUPER_ADMIN_NAME || 'Super Admin',
      email: SUPER_ADMIN_EMAIL,
      password: SUPER_ADMIN_PASSWORD,
      role: 'super_admin',
    });
    console.log(`Super admin created: ${user.email}`);
  }

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(`Failed: ${err.message}`);
  process.exit(1);
});