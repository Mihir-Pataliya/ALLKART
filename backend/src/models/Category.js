const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  icon: { type: String, default: "✳" },
}, { timestamps: true });

module.exports = mongoose.model("Category", categorySchema);
