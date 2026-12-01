const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const userController = require("../controllers/userController");

router.use(authMiddleware);

router.get("/all", userController.getAllUsers);
router.get("/profile", userController.getProfile);
router.put("/profile", userController.updateProfile);

module.exports = router;
