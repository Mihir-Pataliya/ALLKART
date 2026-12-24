const Order = require("../models/Order");
const { listOrdersForUser, updateManagedOrderItems } = require("../services/orders");

async function list(req, res, next) {
  try {
    res.json({ orders: await listOrdersForUser(req.user) });
  } catch (error) {
    next(error);
  }
}

async function updateStatus(req, res, next) {
  try {
    const allowed = ["processing", "shipped", "delivered", "cancelled"];
    if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Choose a valid order status." });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found." });
    res.json({ order: await updateManagedOrderItems(order, req.user, req.body.status) });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, updateStatus };
