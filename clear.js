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
    const result = await User.deleteMany({});
    console.log(`✓ Deleted ${result.deletedCount} users from database`);
    process.exit(0);
  } catch (error) {
    console.error('Error deleting users:', error.message);
    process.exit(1);
  }
})
.catch((err) => {
  console.error('✗ MongoDB Connection Error:', err.message);
  process.exit(1);
});
