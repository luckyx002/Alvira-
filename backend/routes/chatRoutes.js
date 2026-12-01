const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const chatController = require("../controllers/chatController");

router.use(authMiddleware);

router.post("/send", chatController.sendMessage);
router.post("/ai", chatController.chatWithAI);
router.get("/ai/history", chatController.getAIHistory);
router.get("/:projectId", chatController.getProjectMessages);

module.exports = router;
