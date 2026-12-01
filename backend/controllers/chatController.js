const Message = require("../models/Message");
const Project = require("../models/Project");
const AIInteraction = require("../models/AIInteraction");
const { generateAIResponse } = require("../services/aiService");

exports.getProjectMessages = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    const isMember = project.users.some((u) => String(u) === String(req.user.userId));
    if (!isMember) {
      return res.status(403).json({ message: "Access denied" });
    }

    const messages = await Message.find({ projectId }).sort({ timestamp: 1 }).limit(200);
    return res.status(200).json({ messages });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { projectId, receiverId, message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: "Message content is required" });
    }

    const newMessage = new Message({
      projectId: projectId || null,
      senderId: req.user.userId,
      receiverId: receiverId || null,
      senderEmail: req.user.email,
      isAI: false,
      message: String(message).trim(),
    });

    await newMessage.save();
    return res.status(201).json({ message: "Message sent successfully", data: newMessage });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.chatWithAI = async (req, res) => {
  try {
    const { message, projectId } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: "Message prompt is required" });
    }

    let currentFileTree = null;
    let project = null;
    if (projectId) {
      project = await Project.findById(projectId);
      if (project) {
        currentFileTree = project.fileTree;
      }
    }

    const aiResult = await generateAIResponse(message, currentFileTree);

    if (project && aiResult.fileTree) {
      project.fileTree = { ...(project.fileTree || {}), ...aiResult.fileTree };
      project.markModified("fileTree");
      await project.save();
    }

    await AIInteraction.create({
      userId: req.user.userId,
      projectId: projectId || null,
      inputText: String(message),
      response: aiResult.text,
      fileTree: aiResult.fileTree,
    });

    return res.status(200).json({ response: aiResult });
  } catch (error) {
    console.error("AI Chat error:", error);
    return res.status(500).json({ message: "AI Chat Error" });
  }
};

exports.getAIHistory = async (req, res) => {
  try {
    const history = await AIInteraction.find({ userId: req.user.userId })
      .sort({ timestamp: -1 })
      .limit(50);
    return res.status(200).json({ history });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};
