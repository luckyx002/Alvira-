const axios = require("axios");
const Execution = require("../models/Execution");
const Project = require("../models/Project");
const {
  executeProjectOrCode,
  stopProjectServer,
  getRunningServer,
} = require("../services/runnerService");

exports.runCode = async (req, res) => {
  try {
    const { projectId, code, language = "javascript", entryFile = "app.js", fileTree } = req.body;

    if (!code && !fileTree && !projectId) {
      return res.status(400).json({ message: "Code, fileTree, or projectId is required" });
    }

    let project = null;
    let effectiveTree = fileTree || null;

    if (projectId) {
      project = await Project.findById(projectId);
      if (project) {
        if (!effectiveTree) {
          effectiveTree = project.fileTree;
        }
        if (code !== undefined && entryFile) {
          project.fileTree = {
            ...(project.fileTree || {}),
            [entryFile]: { file: { contents: code } },
          };
          project.markModified("fileTree");
          await project.save();
          effectiveTree = project.fileTree;
        }
      }
    }

    const result = await executeProjectOrCode({
      projectId,
      code,
      fileTree: effectiveTree,
      language,
      entryFile,
    });

    await Execution.create({
      userId: req.user.userId,
      projectId: projectId || null,
      code: String(code || JSON.stringify(effectiveTree || {})).slice(0, 10000),
      language,
      output: String(result.output || "").slice(0, 10000),
      status: result.status,
    });

    if (result.status === "error") {
      return res.status(200).json({
        status: "error",
        error: result.output,
        output: result.output,
        isServer: false,
      });
    }

    return res.status(200).json({
      status: "success",
      output: result.output,
      isServer: Boolean(result.isServer),
      port: result.port || null,
      previewBase: result.isServer && projectId ? `/api/code/proxy/${projectId}` : null,
    });
  } catch (error) {
    console.error("Run code error:", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

exports.stopCode = async (req, res) => {
  const { projectId } = req.params;
  stopProjectServer(projectId);
  return res.status(200).json({ message: "Project server stopped" });
};

exports.proxyToProjectServer = async (req, res) => {
  const { projectId } = req.params;
  const server = getRunningServer(projectId);
  if (!server) {
    return res.status(404).json({ message: "Project server is not running. Click Run first." });
  }

  const subPath = req.params[0] ? `/${req.params[0]}` : "/";
  const queryIndex = req.originalUrl.indexOf("?");
  const queryString = queryIndex !== -1 ? req.originalUrl.slice(queryIndex) : "";

  const tryUrls = [
    `http://127.0.0.1:${server.port}${subPath}${queryString}`,
    `http://[::1]:${server.port}${subPath}${queryString}`,
  ];

  let lastError = null;
  for (const targetUrl of tryUrls) {
    try {
      const upstream = await axios({
        method: req.method,
        url: targetUrl,
        data: ["GET", "HEAD"].includes(req.method) ? undefined : req.body,
        validateStatus: () => true,
        timeout: 5000,
      });

      return res.status(upstream.status).send(upstream.data);
    } catch (error) {
      lastError = error;
    }
  }

  return res.status(502).json({
    message: "Failed to reach running project server",
    error: lastError?.message || "Connection error",
  });
};

exports.getExecutionHistory = async (req, res) => {
  try {
    const executions = await Execution.find({ userId: req.user.userId })
      .sort({ timestamp: -1 })
      .limit(50);
    return res.status(200).json({ executions });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
};
