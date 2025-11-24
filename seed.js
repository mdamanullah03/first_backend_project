require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const mongodbUrl = process.env.MONGOdb_URL;

mongoose.connect(mongodbUrl, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(async () => {
  console.log('✓ MongoDB Connected');
  
  try {
    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users');

    // Create test users
    const users = [
      {
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'admin123',
        role: 'Admin',
        isActive: true
      },
      {
        name: 'Manager User',
        email: 'manager@example.com',
        password: 'manager123',
        role: 'Manager',
        isActive: true
      },
      {
        name: 'Support User',
        email: 'support@example.com',
        password: 'support123',
        role: 'Support',
        isActive: true
      }
    ];

    const createdUsers = [];
    for (const userData of users) {
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
    }
    console.log('✓ Test users created:');
    createdUsers.forEach(user => {
      console.log(`  - ${user.email} (${user.role})`);
    });

    process.exit(0);
  } catch (error) {
    console.error('Error creating users:', error.message);
    process.exit(1);
  }
})
.catch((err) => {
  console.error('✗ MongoDB Connection Error:', err.message);
  process.exit(1);
});
