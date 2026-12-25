import mongoose from "mongoose";
import  connectDB from "../src/config/db.js";
import { User, ROLES } from "../src/modules/users/user.model.js";

const [name, phone] = process.argv.slice(2);

if (!name || !phone) {
  console.log('Usage: node scripts/createSuperAdmin.js "Your Name" 9876543210');
  process.exit(1);
}

await connectDB();

const existing = await User.findOne({ phone });
if (existing) {
  console.log("A user with this phone number already exists");
} else {
  await User.create({ name, phone, role: ROLES.SUPER_ADMIN });
  console.log("Super Admin created:", name, phone);
}

await mongoose.disconnect();