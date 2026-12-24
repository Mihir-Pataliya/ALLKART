const express = require("express");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { requireAuth, allowRoles } = require("../middleware/auth");
const { list, updateStatus } = require("../controllers/orders");
const httpError = require("../utils/httpError");

const router = express.Router();

router.post("/", requireAuth, allowRoles("customer"), async (req, res, next) => {
  const { items, shippingAddress } = req.body || {};
  const addressFields = ["name", "line1", "city", "postalCode", "country"];
  if (!Array.isArray(items) || items.length === 0 || !shippingAddress || addressFields.some((field) => (
    typeof shippingAddress[field] !== "string" || !shippingAddress[field].trim()
  ))) {
    return res.status(400).json({ message: "Add at least one item and complete the shipping address." });
  }

  const reserved = [];
  try {
    const orderItems = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw httpError(400, "Each item quantity must be between 1 and 50.");
      const product = await Product.findOneAndUpdate(
        { _id: item.product, active: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );
      if (!product) throw httpError(409, "An item is unavailable or has insufficient stock. Please refresh your cart.");
      reserved.push({ product: product._id, quantity });
      orderItems.push({
        product: product._id,
        seller: product.seller,
        name: product.name,
        image: product.image,
        quantity,
        unitPrice: product.price,
        status: "placed",
      });
    }
    const total = Number(orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2));
    const order = await Order.create({
      customer: req.user._id,
      items: orderItems,
      total,
      shippingAddress: Object.fromEntries(addressFields.map((field) => [field, shippingAddress[field].trim()])),
    });
    res.status(201).json({ order });
  } catch (error) {
    await Promise.all(reserved.map(({ product, quantity }) => Product.updateOne({ _id: product }, { $inc: { stock: quantity } })));
    if (error.status) return res.status(error.status).json({ message: error.message });
    next(error);
  }
});

router.get("/", requireAuth, list);
router.patch("/:id/status", requireAuth, allowRoles("seller", "admin"), updateStatus);

module.exports = router;
