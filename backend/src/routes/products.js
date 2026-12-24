const express = require("express");
const Product = require("../models/Product");
const { requireAuth, allowRoles } = require("../middleware/auth");
const escapeRegex = require("../utils/escapeRegex");

const router = express.Router();
const editableFields = ["name", "description", "category", "price", "compareAtPrice", "image", "stock", "badge"];

router.get("/", async (req, res, next) => {
  try {
    const query = { active: true };
    if (typeof req.query.category === "string" && req.query.category !== "All") query.category = req.query.category;
    if (typeof req.query.search === "string" && req.query.search) {
      const safe = escapeRegex(req.query.search);
      query.$or = [{ name: new RegExp(safe, "i") }, { description: new RegExp(safe, "i") }, { category: new RegExp(safe, "i") }];
    }
    const products = await Product.find(query).populate("seller", "storeName").sort({ createdAt: -1 }).limit(100);
    res.json({ products });
  } catch (error) {
    next(error);
  }
});

router.get("/mine", requireAuth, allowRoles("seller", "admin"), async (req, res, next) => {
  try {
    const productsQuery = Product.find(req.user.role === "admin" ? {} : { seller: req.user._id }).sort({ createdAt: -1 });
    if (req.user.role === "admin") productsQuery.populate("seller", "storeName");
    const products = await productsQuery;
    res.json({ products });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, active: true }).populate("seller", "storeName");
    if (!product) return res.status(404).json({ message: "That product could not be found." });
    res.json({ product });
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, allowRoles("seller"), async (req, res, next) => {
  try {
    const data = Object.fromEntries(editableFields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
    const product = await Product.create({ ...data, seller: req.user._id });
    res.status(201).json({ product });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", requireAuth, allowRoles("seller", "admin"), async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, seller: req.user._id };
    const data = Object.fromEntries(editableFields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
    const product = await Product.findOneAndUpdate(filter, data, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ message: "Product not found or you don't manage it." });
    res.json({ product });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", requireAuth, allowRoles("seller", "admin"), async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, seller: req.user._id };
    const product = await Product.findOneAndDelete(filter);
    if (!product) return res.status(404).json({ message: "Product not found or you don't manage it." });
    res.json({ message: "Product removed." });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
