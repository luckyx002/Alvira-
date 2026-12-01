const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AIInteraction = require("../models/AIInteraction");
const Execution = require("../models/Execution");

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user.userId } })
      .select("username email avatar bio role")
      .sort({ email: 1 });
    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const [aiHistory, executions] = await Promise.all([
      AIInteraction.find({ userId: req.user.userId }).sort({ timestamp: -1 }).limit(30),
      Execution.find({ userId: req.user.userId }).sort({ timestamp: -1 }).limit(30),
    ]);

    return res.status(200).json({
      user: user.toSafeObject(),
      aiHistory,
      executions,
    });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { username, bio, avatar, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (username !== undefined) user.username = String(username).trim();
    if (bio !== undefined) user.bio = String(bio).slice(0, 300);
    if (avatar !== undefined) user.avatar = String(avatar).trim();

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to set a new password" });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters" });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    await user.save();
    return res.status(200).json({
      message: "Profile updated successfully",
      user: user.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};
