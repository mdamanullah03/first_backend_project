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
    const users = await User.find();
    console.log(`\n✓ Found ${users.length} users in database:\n`);
    
    users.forEach((user, index) => {
      console.log(`${index + 1}. Email: ${user.email}`);
      console.log(`   Name: ${user.name}`);
      console.log(`   Role: ${user.role}`);
      console.log(`   Active: ${user.isActive}\n`);
    });

    if (users.length === 0) {
      console.log('⚠️  No users found! Run: node seed.js');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})
.catch((err) => {
  console.error('✗ MongoDB Connection Error:', err.message);
  process.exit(1);
});
