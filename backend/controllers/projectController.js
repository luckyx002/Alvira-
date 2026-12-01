const Project = require("../models/Project");
const User = require("../models/User");
const Message = require("../models/Message");

exports.createProject = async (req, res) => {
  try {
    const rawName = req.body.name || req.body.projectName;
    const description = req.body.description || "";

    if (!rawName || !String(rawName).trim()) {
      return res.status(400).json({ message: "Project name is required" });
    }

    const normalizedName = String(rawName).trim().toLowerCase();
    const existing = await Project.findOne({ name: normalizedName });
    if (existing) {
      return res.status(400).json({ message: "Project with this name already exists" });
    }

    const newProject = new Project({
      name: normalizedName,
      description: String(description).trim(),
      owner: req.user.userId,
      users: [req.user.userId],
    });

    await newProject.save();
    const populated = await Project.findById(newProject._id).populate("users", "-password");

    return res.status(201).json({
      message: "Project created successfully",
      project: {
        ...populated.toObject(),
        projectName: populated.name,
      },
    });
  } catch (error) {
    console.error("Create project error:", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.getAllProjects = async (req, res) => {
  try {
    const projects = await Project.find({ users: req.user.userId })
      .populate("users", "username email avatar role")
      .populate("owner", "username email")
      .sort({ updatedAt: -1 });

    return res.status(200).json({ projects });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.getProjectById = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId)
      .populate("users", "username email avatar bio role")
      .populate("owner", "username email");

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isMember = project.users.some(
      (u) => String(u._id) === String(req.user.userId)
    );
    if (!isMember) {
      return res.status(403).json({ message: "Access denied to this project" });
    }

    const messages = await Message.find({ projectId: project._id })
      .sort({ timestamp: 1 })
      .limit(200);

    return res.status(200).json({ project, messages });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.updateProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { name, description } = req.body;
    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isMember = project.users.some((u) => String(u) === String(req.user.userId));
    if (!isMember) {
      return res.status(403).json({ message: "Not authorized to update this project" });
    }

    if (name && String(name).trim()) {
      project.name = String(name).trim().toLowerCase();
    }
    if (description !== undefined) {
      project.description = String(description).trim();
    }

    await project.save();
    return res.status(200).json({ message: "Project updated", project });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.deleteProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Role-based access: only project owner or admin can delete projects (Section 13.2)
    if (
      String(project.owner) !== String(req.user.userId) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ message: "Only the project owner can delete this project" });
    }

    await Message.deleteMany({ projectId: project._id });
    await Project.findByIdAndDelete(projectId);

    return res.status(200).json({ message: "Project deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.addCollaborators = async (req, res) => {
  try {
    const { projectId, collaboratorEmail, users } = req.body;
    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isMember = project.users.some((u) => String(u) === String(req.user.userId));
    if (!isMember) {
      return res.status(403).json({ message: "Only project members can add collaborators" });
    }

    const userIdsToAdd = [];

    if (Array.isArray(users) && users.length > 0) {
      for (const id of users) {
        const found = await User.findById(id);
        if (found) userIdsToAdd.push(found._id);
      }
    }

    if (collaboratorEmail) {
      const foundByEmail = await User.findOne({
        email: String(collaboratorEmail).trim().toLowerCase(),
      });
      if (!foundByEmail) {
        return res.status(404).json({ message: "User not found" });
      }
      userIdsToAdd.push(foundByEmail._id);
    }

    if (userIdsToAdd.length === 0) {
      return res.status(400).json({ message: "No valid collaborators provided" });
    }

    const existingSet = new Set(project.users.map((u) => String(u)));
    for (const id of userIdsToAdd) {
      if (!existingSet.has(String(id))) {
        project.users.push(id);
        existingSet.add(String(id));
      }
    }

    await project.save();
    const updated = await Project.findById(projectId).populate("users", "username email avatar role");

    return res.status(200).json({
      message: "Collaborator added successfully",
      project: updated,
    });
  } catch (error) {
    console.error("Add collaborator error:", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.removeCollaborator = async (req, res) => {
  try {
    const { projectId, userId } = req.body;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (String(project.owner) !== String(req.user.userId) && req.user.role !== "admin") {
      return res.status(403).json({ message: "Only the project owner can remove collaborators" });
    }

    if (String(project.owner) === String(userId)) {
      return res.status(400).json({ message: "Cannot remove the project owner" });
    }

    project.users = project.users.filter((u) => String(u) !== String(userId));
    await project.save();

    const updated = await Project.findById(projectId).populate("users", "username email avatar role");
    return res.status(200).json({ message: "Collaborator removed", project: updated });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.updateFileTree = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { fileTree } = req.body;

    if (!fileTree || typeof fileTree !== "object") {
      return res.status(400).json({ message: "Valid fileTree object is required" });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isMember = project.users.some((u) => String(u) === String(req.user.userId));
    if (!isMember) {
      return res.status(403).json({ message: "Access denied" });
    }

    project.fileTree = fileTree;
    project.markModified("fileTree");
    await project.save();

    return res.status(200).json({ message: "File tree updated", fileTree: project.fileTree });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};
