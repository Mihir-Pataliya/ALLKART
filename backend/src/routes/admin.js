const express = require("express");
const User = require("../models/User");
const Order = require("../models/Order");
const { requireAuth, allowRoles } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth, allowRoles("admin"));

router.get("/sellers", async (req, res, next) => {
  try {
    const sellers = await User.find({ role: "seller" }).select("-password").sort({ createdAt: -1 });
    res.json({ sellers });
  } catch (error) {
    next(error);
  }
});

router.patch("/sellers/:id/status", async (req, res, next) => {
  try {
    if (!["approved", "rejected"].includes(req.body.status)) return res.status(400).json({ message: "Choose approved or rejected." });
    const seller = await User.findOneAndUpdate(
      { _id: req.params.id, role: "seller" },
      { status: req.body.status },
      { new: true, runValidators: true }
    ).select("-password");
    if (!seller) return res.status(404).json({ message: "Seller application not found." });
    res.json({ seller });
  } catch (error) {
    next(error);
  }
});

router.patch("/users/:id/status", async (req, res, next) => {
  try {
    if (typeof req.body.active !== "boolean") return res.status(400).json({ message: "Choose an enabled or disabled account status." });
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: "customer" },
      { active: req.body.active },
      { new: true, runValidators: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "Customer account not found." });
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

router.get("/users", async (req, res, next) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 }).limit(500);
    res.json({ users });
  } catch (error) {
    next(error);
  }
});

router.get("/orders", async (req, res, next) => {
  try {
    res.json({ orders: await Order.find().populate("customer", "name email").sort({ createdAt: -1 }).limit(500) });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
