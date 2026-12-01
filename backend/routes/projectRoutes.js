const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const projectController = require("../controllers/projectController");

router.use(authMiddleware);

router.post("/create", projectController.createProject);
router.get("/all", projectController.getAllProjects);
router.put("/add-user", projectController.addCollaborators);
router.post("/add-collaborator", projectController.addCollaborators);
router.put("/remove-user", projectController.removeCollaborator);
router.get("/:projectId", projectController.getProjectById);
router.put("/:projectId", projectController.updateProject);
router.delete("/:projectId", projectController.deleteProject);
router.put("/:projectId/file-tree", projectController.updateFileTree);

module.exports = router;
