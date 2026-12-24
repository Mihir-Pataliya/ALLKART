const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  storeName: user.storeName,
});
const issueToken = (user) => jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !emailPattern.test(email.trim())
      || typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ message: "Add your name, a valid email, and a password of at least 8 characters." });
    }
    const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password: await bcrypt.hash(password, 12) });
    res.status(201).json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with that email already exists." });
    next(error);
  }
});

router.post("/seller/register", async (req, res, next) => {
  try {
    const { name, email, password, storeName } = req.body || {};
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !emailPattern.test(email.trim())
      || typeof storeName !== "string" || !storeName.trim() || typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ message: "Complete every field. Passwords must be at least 8 characters." });
    }
    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 12),
      role: "seller",
      status: "pending",
      storeName: storeName.trim(),
    });
    res.status(201).json({ user: publicUser(user), message: "Application received. An admin must approve your seller account before you can list products." });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with that email already exists." });
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email: submittedEmail, password } = req.body || {};
    const email = typeof submittedEmail === "string" ? submittedEmail.trim().toLowerCase() : "";
    const user = await User.findOne({ email }).select("+password");
    if (!user || typeof password !== "string" || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    if (!user.active) return res.status(403).json({ message: "This account has been disabled. Contact AllKart support." });
    res.json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
