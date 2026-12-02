const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Project = require("./models/Project");
const Message = require("./models/Message");
const AIInteraction = require("./models/AIInteraction");
const { getJwtSecret } = require("./middleware/auth");
const { generateAIResponse } = require("./services/aiService");

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || "").split(" ")[1];
      const projectId = socket.handshake.query?.projectId;

      if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
        return next(new Error("Invalid projectId"));
      }
      if (!token) {
        return next(new Error("Authentication error"));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      const project = await Project.findById(projectId);
      if (!project) {
        return next(new Error("Project not found"));
      }

      const isMember = project.users.some((u) => String(u) === String(decoded.userId));
      if (!isMember) {
        return next(new Error("Access denied to project"));
      }

      socket.user = decoded;
      socket.projectId = String(project._id);
      return next();
    } catch (err) {
      return next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    socket.roomId = socket.projectId;
    socket.join(socket.roomId);

    socket.on("project-message", async (data) => {
      try {
        const messageText = String(data?.message || "").trim();
        if (!messageText) return;

        const savedUserMsg = await Message.create({
          projectId: socket.projectId,
          senderId: socket.user.userId,
          senderEmail: socket.user.email,
          isAI: false,
          message: messageText,
        });

        // Broadcast to other collaborators in the room
        socket.broadcast.to(socket.roomId).emit("project-message", {
          _id: savedUserMsg._id,
          senderId: socket.user.userId,
          senderEmail: socket.user.email,
          isAI: false,
          message: messageText,
          timestamp: savedUserMsg.timestamp,
        });

        // Handle @alvira and @ai mentions in real time
        if (/@(alvira|ai)\b/i.test(messageText)) {
          const project = await Project.findById(socket.projectId);
          const aiResult = await generateAIResponse(messageText, project?.fileTree || null);

          if (project && aiResult.fileTree) {
            project.fileTree = { ...(project.fileTree || {}), ...aiResult.fileTree };
            project.markModified("fileTree");
            await project.save();
          }

          await AIInteraction.create({
            userId: socket.user.userId,
            projectId: socket.projectId,
            inputText: messageText,
            response: aiResult.text,
            fileTree: aiResult.fileTree,
          });

          const savedAIMsg = await Message.create({
            projectId: socket.projectId,
            senderId: null,
            senderEmail: "Alvira",
            isAI: true,
            message: aiResult.text,
            fileTree: aiResult.fileTree,
          });

          io.to(socket.roomId).emit("project-message", {
            _id: savedAIMsg._id,
            senderId: null,
            senderEmail: "Alvira",
            isAI: true,
            message: aiResult.text,
            fileTree: aiResult.fileTree,
            timestamp: savedAIMsg.timestamp,
          });
        }
      } catch (err) {
        console.error("[Socket] project-message error:", err.message);
      }
    });

    socket.on("file-tree-update", async (data) => {
      try {
        if (!data?.fileTree) return;
        const project = await Project.findById(socket.projectId);
        if (!project) return;
        project.fileTree = data.fileTree;
        project.markModified("fileTree");
        await project.save();
        socket.broadcast.to(socket.roomId).emit("file-tree-update", {
          fileTree: data.fileTree,
          updatedBy: socket.user.email,
        });
      } catch (err) {
        console.error("[Socket] file-tree-update error:", err.message);
      }
    });

    socket.on("disconnect", () => {
      socket.leave(socket.roomId);
    });
  });

  return io;
}

module.exports = { initSocket };
