require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const mongodbUrl = process.env.MONGOdb_URL;

async function setup() {
  try {
    console.log('🔄 Starting automatic setup...\n');

    // Connect to MongoDB
    await mongoose.connect(mongodbUrl, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✓ MongoDB Connected\n');

    // Clear existing users
    await User.deleteMany({});
    console.log('✓ Cleared existing users\n');

    // Create test users with proper password hashing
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

    console.log('✓ Test users created:\n');
    createdUsers.forEach((user, index) => {
      console.log(`  ${index + 1}. Email: ${user.email}`);
      console.log(`     Password: ${users[index].password}`);
      console.log(`     Role: ${user.role}\n`);
    });

    console.log('✅ Setup complete!\n');
    console.log('📝 Next steps:');
    console.log('   1. Run: npm run dev');
    console.log('   2. Open Postman');
    console.log('   3. POST to http://localhost:5000/api/auth/login');
    console.log('   4. Use any of the credentials above\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

setup();
