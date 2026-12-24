const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["placed", "processing", "shipped", "delivered", "cancelled"], default: "placed" },
  }],
  total: { type: Number, required: true, min: 0 },
  shippingAddress: {
    name: { type: String, required: true },
    line1: { type: String, required: true },
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  status: { type: String, enum: ["placed", "processing", "shipped", "delivered", "cancelled"], default: "placed" },
}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);
