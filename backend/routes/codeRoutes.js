const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const codeController = require("../controllers/codeController");

// Proxy route supports iframe/fetch preview without requiring custom auth headers in sub-requests
router.all("/proxy/:projectId", codeController.proxyToProjectServer);
router.all("/proxy/:projectId/*", codeController.proxyToProjectServer);

router.post("/run", authMiddleware, codeController.runCode);
router.post("/stop/:projectId", authMiddleware, codeController.stopCode);
router.get("/history", authMiddleware, codeController.getExecutionHistory);

module.exports = router;
