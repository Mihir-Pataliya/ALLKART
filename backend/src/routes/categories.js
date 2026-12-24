const express = require("express");
const Category = require("../models/Category");
const { requireAuth, allowRoles } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    res.json({ categories: await Category.find().sort({ name: 1 }) });
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, allowRoles("admin"), async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ message: "Category name is required." });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const category = await Category.create({ name, slug, icon: req.body.icon || "✳" });
    res.status(201).json({ category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That category already exists." });
    next(error);
  }
});

router.delete("/:id", requireAuth, allowRoles("admin"), async (req, res, next) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found." });
    res.json({ message: "Category removed." });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
