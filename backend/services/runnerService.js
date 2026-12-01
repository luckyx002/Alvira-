const fs = require("fs");
const os = require("os");
const path = require("path");
const net = require("net");
const { spawn } = require("child_process");

// Map of projectId -> { proc, port, logs, workDir }
const runningServers = new Map();

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function stopProjectServer(projectId) {
  const key = String(projectId);
  const existing = runningServers.get(key);
  if (existing) {
    try {
      existing.proc.kill("SIGTERM");
    } catch {
      // Ignore already exited process
    }
    runningServers.delete(key);
  }
}

function getRunningServer(projectId) {
  return runningServers.get(String(projectId)) || null;
}

function writeFileTreeToDir(baseDir, fileTree) {
  fs.mkdirSync(baseDir, { recursive: true });
  for (const [fileName, node] of Object.entries(fileTree || {})) {
    const safeName = path.basename(fileName);
    if (!safeName) continue;
    const contents = node?.file?.contents ?? "";
    fs.writeFileSync(path.join(baseDir, safeName), contents, "utf8");
  }
}

function runCommandWithTimeout(command, args, options, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const child = spawn(command, args, options);
    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
        resolve({
          status: "error",
          output: stderr || "Execution timed out (exceeded 6s limit)",
        });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ status: "error", output: err.message });
      }
    });

    child.on("close", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (code !== 0) {
          resolve({ status: "error", output: stderr || stdout || `Exited with code ${code}` });
        } else {
          resolve({ status: "success", output: stdout || "(Program exited with no output)" });
        }
      }
    });
  });
}

/**
 * Runs either a standalone JS/Python snippet or starts a Node/Express project
 * from `fileTree` on a local ephemeral port for live route previewing.
 */
async function executeProjectOrCode({ projectId, code, fileTree, language = "javascript", entryFile = "app.js" }) {
  const backendNodeModules = path.resolve(__dirname, "..", "node_modules");
  const env = {
    ...process.env,
    NODE_PATH: process.env.NODE_PATH
      ? `${backendNodeModules}${path.delimiter}${process.env.NODE_PATH}`
      : backendNodeModules,
  };

  // Python snippet execution
  if (String(language).toLowerCase() === "python") {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-py-"));
    const scriptPath = path.join(workDir, "main.py");
    fs.writeFileSync(scriptPath, code || "", "utf8");
    const pythonCmd = process.platform === "win32" ? "python" : "python3";
    const result = await runCommandWithTimeout(pythonCmd, [scriptPath], { cwd: workDir, env });
    fs.rmSync(workDir, { recursive: true, force: true });
    return { ...result, isServer: false };
  }

  // If fileTree has an entry file that starts an HTTP/Express server, boot it for live preview
  const targetCode = code ?? fileTree?.[entryFile]?.file?.contents ?? "";
  const looksLikeServer =
    /\b(app\.listen|http\.createServer|createServer\s*\()\b/.test(targetCode) &&
    Boolean(projectId);

  if (looksLikeServer) {
    stopProjectServer(projectId);
    const workDir = path.join(os.tmpdir(), `ai-agent-proj-${String(projectId)}`);
    const treeToWrite = fileTree ? { ...fileTree } : {};
    if (code !== undefined) {
      treeToWrite[entryFile] = { file: { contents: code } };
    }
    writeFileTreeToDir(workDir, treeToWrite);

    const port = await getFreePort();
    const child = spawn(process.execPath, [entryFile], {
      cwd: workDir,
      env: { ...env, PORT: String(port) },
    });

    const serverEntry = { proc: child, port, logs: [], workDir };
    runningServers.set(String(projectId), serverEntry);

    return await new Promise((resolve) => {
      let resolved = false;
      let startupErr = "";

      const finish = (payload) => {
        if (!resolved) {
          resolved = true;
          resolve(payload);
        }
      };

      const checkReady = setTimeout(() => {
        finish({
          status: "success",
          isServer: true,
          port,
          output: serverEntry.logs.join("") || `Server is running on port ${port}`,
        });
      }, 650);

      child.stdout.on("data", (chunk) => {
        const text = chunk.toString();
        serverEntry.logs.push(text);
        if (/listening|running on port/i.test(text)) {
          clearTimeout(checkReady);
          finish({
            status: "success",
            isServer: true,
            port,
            output: serverEntry.logs.join(""),
          });
        }
      });

      child.stderr.on("data", (chunk) => {
        const text = chunk.toString();
        startupErr += text;
        serverEntry.logs.push(text);
      });

      child.on("close", (exitCode) => {
        clearTimeout(checkReady);
        if (runningServers.get(String(projectId))?.proc === child) {
          runningServers.delete(String(projectId));
        }
        if (!resolved) {
          finish({
            status: exitCode === 0 ? "success" : "error",
            isServer: false,
            output: startupErr || serverEntry.logs.join("") || `Exited with code ${exitCode}`,
          });
        }
      });
    });
  }

  // Otherwise run as a finite JS script
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-js-"));
  if (fileTree) {
    writeFileTreeToDir(workDir, fileTree);
  }
  const scriptName = entryFile && entryFile.endsWith(".js") ? entryFile : "snippet.js";
  fs.writeFileSync(path.join(workDir, scriptName), targetCode, "utf8");

  const result = await runCommandWithTimeout(process.execPath, [scriptName], { cwd: workDir, env });
  fs.rmSync(workDir, { recursive: true, force: true });
  return { ...result, isServer: false };
}

module.exports = {
  executeProjectOrCode,
  stopProjectServer,
  getRunningServer,
};
