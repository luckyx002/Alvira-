const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getJwtSecret } = require("../middleware/auth");
const { sendVerificationEmail, sendPasswordResetEmail } = require("../utils/sendEmail");

exports.signup = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const requireVerification = process.env.REQUIRE_EMAIL_VERIFICATION === "true";

    const user = new User({
      username: username ? String(username).trim() : normalizedEmail.split("@")[0],
      email: normalizedEmail,
      password: hashedPassword,
      isVerified: !requireVerification,
    });

    await user.save();
    await sendVerificationEmail(user.email, user._id);

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      message: "User registered successfully! Please verify your email.",
      token,
      user: user.toSafeObject(),
    });
  } catch (error) {
    console.error("Signup error:", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.isVerified = true;
    await user.save();

    return res.status(200).json({ message: "Email verified successfully!" });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (process.env.REQUIRE_EMAIL_VERIFICATION === "true" && !user.isVerified) {
      return res.status(403).json({ message: "Please verify your email before logging in." });
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    return res.status(200).json({ token, user: user.toSafeObject() });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.status(200).json({ message: "If the email exists, a reset link has been sent." });
    }

    const resetToken = crypto.randomBytes(24).toString("hex");
    user.resetToken = resetToken;
    user.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    await sendPasswordResetEmail(user.email, resetToken);

    return res.status(200).json({ message: "Password reset instructions sent." });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: "Valid token and password (min 6 chars) are required" });
    }

    const user = await User.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetToken = null;
    user.resetTokenExpiry = null;
    await user.save();

    return res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};
