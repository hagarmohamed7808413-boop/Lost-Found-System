// seedItems.js
// Adds realistic sample items for testing search, filtering, and pagination.

const mongoose = require('mongoose');
const User = require('./models/User');
const Item = require('./models/Item');

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding');

    // Find existing test users.
    const sara = await User.findOne({ email: 'sara@example.com' });
    const omar = await User.findOne({ email: 'omar@example.com' });

    if (!sara || !omar) {
      throw new Error('Sara and Omar must exist. Create their accounts first.');
    }

    const sampleItems = [
      {
        title: 'Black Samsung Phone',
        description: 'A black Samsung phone found near the library.',
        category: 'Electronics',
        type: 'found',
        location: 'University Library',
        date: new Date(),
        user: sara._id,
      },
      {
        title: 'Lost Student ID Card',
        description: 'A student ID card was lost near the main gate.',
        category: 'Documents',
        type: 'lost',
        location: 'Main Gate',
        date: new Date(Date.now() - 86400000),
        user: omar._id,
      },
      {
        title: 'Brown Leather Wallet',
        description: 'A brown leather wallet containing some cards.',
        category: 'Wallets & Cards',
        type: 'lost',
        location: 'University Cafeteria',
        date: new Date(Date.now() - 2 * 86400000),
        user: sara._id,
      },
      {
        title: 'Silver House Keys',
        description: 'A set of silver keys attached to a blue keychain.',
        category: 'Keys',
        type: 'found',
        location: 'Engineering Building',
        date: new Date(Date.now() - 3 * 86400000),
        user: omar._id,
      },
      {
        title: 'Blue Backpack',
        description: 'A blue backpack left inside a classroom.',
        category: 'Bags',
        type: 'found',
        location: 'Room 204',
        date: new Date(Date.now() - 4 * 86400000),
        user: sara._id,
      },
      {
        title: 'White Lab Coat',
        description: 'A white lab coat with a name tag.',
        category: 'Clothing',
        type: 'lost',
        location: 'Science Building',
        date: new Date(Date.now() - 5 * 86400000),
        user: omar._id,
      },
      {
        title: 'Wireless Earbuds',
        description: 'A small black wireless earbuds case.',
        category: 'Electronics',
        type: 'lost',
        location: 'University Garden',
        date: new Date(Date.now() - 6 * 86400000),
        user: sara._id,
      },
      {
        title: 'Gold Bracelet',
        description: 'A thin gold-colored bracelet.',
        category: 'Accessories',
        type: 'found',
        location: 'Sports Center',
        date: new Date(Date.now() - 7 * 86400000),
        user: omar._id,
      },
      {
        title: 'Red Notebook',
        description: 'A red notebook containing lecture notes.',
        category: 'Other',
        type: 'lost',
        location: 'Lecture Hall 3',
        date: new Date(Date.now() - 8 * 86400000),
        user: sara._id,
      },
      {
        title: 'USB Flash Drive',
        description: 'A black USB flash drive found in the computer lab.',
        category: 'Electronics',
        type: 'found',
        location: 'Computer Lab',
        date: new Date(Date.now() - 9 * 86400000),
        user: omar._id,
      },
    ];

    let created = 0;
    let skipped = 0;

    for (const data of sampleItems) {
      const exists = await Item.findOne({
        title: data.title,
        user: data.user,
      });

      if (exists) {
        skipped++;
        continue;
      }

      await Item.create(data);
      created++;
    }

    console.log(`Seeding complete: ${created} created, ${skipped} skipped`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error(`Seeding failed: ${err.message}`);
  process.exit(1);
});