const mongoose = require("mongoose");
const User = require("../models/User");
const Category = require("../models/Category");

const categories = [
  { name: "Tech & gadgets", slug: "tech-gadgets", icon: "⌘" },
  { name: "Home & living", slug: "home-living", icon: "⌂" },
  { name: "Style", slug: "style", icon: "✳" },
  { name: "Beauty", slug: "beauty", icon: "✿" },
  { name: "Outdoors", slug: "outdoors", icon: "⌁" },
];

async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required to start AllKart.");
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  await Promise.all(categories.map((category) => Category.updateOne(
    { slug: category.slug }, { $setOnInsert: category }, { upsert: true }
  )));

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.toLowerCase();
    const existing = await User.findOne({ email });
    if (!existing) await User.create({
      name: process.env.ADMIN_NAME || "AllKart Admin",
      email,
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      role: "admin",
      status: "approved",
    });
  }
}

module.exports = connectDB;
