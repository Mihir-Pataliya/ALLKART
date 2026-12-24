const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ["customer", "seller", "admin"], default: "customer" },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "approved" },
  active: { type: Boolean, default: true },
  storeName: { type: String, trim: true, maxlength: 100 },
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
