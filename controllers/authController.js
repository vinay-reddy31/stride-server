const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email };
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    return res.status(409).json({ message: "Email already registered" });
  }
  const user = await User.create({ name, email, password });
  res.status(201).json({
    user: publicUser(user),
    token: generateToken(user._id),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  res.json({
    user: publicUser(user),
    token: generateToken(user._id),
  });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const update = {};
  if (name !== undefined) {
    if (!name.trim()) return res.status(400).json({ message: "Name cannot be empty" });
    update.name = name.trim();
  }
  if (email !== undefined) {
    const lower = email.toLowerCase().trim();
    if (!/^\S+@\S+\.\S+$/.test(lower)) {
      return res.status(400).json({ message: "Invalid email" });
    }
    if (lower !== req.user.email) {
      const taken = await User.findOne({ email: lower, _id: { $ne: req.user._id } });
      if (taken) return res.status(409).json({ message: "Email already in use" });
    }
    update.email = lower;
  }
  const user = await User.findByIdAndUpdate(req.user._id, update, { new: true });
  res.json({ user: publicUser(user) });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "Current and new password are required" });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: "New password must be at least 6 characters" });
  }
  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.matchPassword(currentPassword))) {
    return res.status(401).json({ message: "Current password is incorrect" });
  }
  user.password = newPassword;
  await user.save();
  res.json({ ok: true });
});

module.exports = { register, login, me, updateProfile, changePassword };
