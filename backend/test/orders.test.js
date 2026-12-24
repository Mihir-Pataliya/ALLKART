const test = require("node:test");
const assert = require("node:assert/strict");
const { updateManagedOrderItems } = require("../src/services/orders");

function item(seller, status = "placed") {
  return {
    seller: { equals: (id) => id === seller },
    status,
  };
}

function orderWith(items) {
  return {
    items,
    status: "placed",
    saved: false,
    async save() { this.saved = true; },
  };
}

test("a seller can update only their own order lines", async () => {
  const sellerItem = item("seller-a");
  const otherSellerItem = item("seller-b");
  const order = orderWith([sellerItem, otherSellerItem]);

  await updateManagedOrderItems(order, { role: "seller", _id: "seller-a" }, "shipped");

  assert.equal(sellerItem.status, "shipped");
  assert.equal(otherSellerItem.status, "placed");
  assert.equal(order.status, "processing");
  assert.equal(order.saved, true);
});

test("a seller cannot update an order with no items they own", async () => {
  const order = orderWith([item("seller-b")]);

  await assert.rejects(
    updateManagedOrderItems(order, { role: "seller", _id: "seller-a" }, "shipped"),
    (error) => error.status === 403
  );
  assert.equal(order.saved, false);
});

test("an administrator can update every order line", async () => {
  const order = orderWith([item("seller-a"), item("seller-b")]);

  await updateManagedOrderItems(order, { role: "admin", _id: "admin" }, "processing");

  assert.deepEqual(order.items.map((entry) => entry.status), ["processing", "processing"]);
  assert.equal(order.status, "processing");
});
