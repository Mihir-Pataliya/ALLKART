require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./src/config/db");

const app = express();
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",").map((origin) => origin.trim())
  : "http://localhost:3000";

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "AllKart API" }));
app.use("/api/auth", require("./src/routes/auth"));
app.use("/api/products", require("./src/routes/products"));
app.use("/api/categories", require("./src/routes/categories"));
app.use("/api/orders", require("./src/routes/orders"));
app.use("/api/admin", require("./src/routes/admin"));

app.use((req, res) => res.status(404).json({ message: "That API route could not be found." }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(error);
  res.status(500).json({ message: "Something went wrong. Please try again." });
});

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("Set JWT_SECRET to a random value of at least 32 characters.");
  }
  await connectDB();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`AllKart API listening on port ${port}`));
}

if (require.main === module) {
  start().catch((error) => {
    console.error("AllKart failed to start:", error.message);
    process.exitCode = 1;
  });
}

module.exports = app;
