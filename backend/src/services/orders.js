const Order = require("../models/Order");
const httpError = require("../utils/httpError");

async function listOrdersForUser(user) {
  const filter = user.role === "admin" ? {} : user.role === "seller"
    ? { "items.seller": user._id }
    : { customer: user._id };
  const query = Order.find(filter).sort({ createdAt: -1 });
  if (user.role === "admin") query.populate("customer", "name email");
  else if (user.role === "seller") query.populate("customer", "name");
  const orders = await query;

  if (user.role !== "seller") return orders;
  return orders.map((order) => {
    const plain = order.toObject();
    plain.items = plain.items.filter((item) => item.seller.toString() === user._id.toString());
    plain.total = Number(plain.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2));
    const statuses = plain.items.map((item) => item.status || order.status);
    plain.status = statuses.every((status) => status === statuses[0]) ? statuses[0] : "processing";
    return plain;
  });
}

async function updateManagedOrderItems(order, user, status) {
  const managedItems = user.role === "seller"
    ? order.items.filter((item) => item.seller.equals(user._id))
    : order.items;
  if (managedItems.length === 0) throw httpError(403, "You don't manage any items in this order.");
  if (managedItems.every((item) => ["cancelled", "delivered"].includes(item.status || order.status))) {
    throw httpError(409, "These order items are already complete.");
  }

  managedItems
    .filter((item) => !["cancelled", "delivered"].includes(item.status || order.status))
    .forEach((item) => { item.status = status; });
  const statuses = order.items.map((item) => item.status || order.status);
  order.status = statuses.every((itemStatus) => itemStatus === statuses[0]) ? statuses[0] : "processing";
  await order.save();
  return order;
}

module.exports = { listOrdersForUser, updateManagedOrderItems };
