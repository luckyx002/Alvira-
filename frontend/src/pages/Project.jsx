import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  FileCode2,
  Loader2,
  Play,
  Plus,
  Send,
  Sparkles,
  Square,
  Terminal,
  User,
  Users,
  X,
} from "lucide-react";
import axios from "../config/axios";
import { useUser } from "../context/UserContext";
import { disconnectSocket, initializeSocket } from "../config/socket";

export default function Project() {
  const { projectId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useUser();

  const [project, setProject] = useState(location.state?.project || null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState(new Set());

  const [isCollaboratorDrawerOpen, setIsCollaboratorDrawerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [fileTree, setFileTree] = useState({});
  const [openFiles, setOpenFiles] = useState(["app.js"]);
  const [currentFile, setCurrentFile] = useState("app.js");

  const [isNewFileOpen, setIsNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  // Execution & Live Preview state
  const [isRunning, setIsRunning] = useState(false);
  const [showOutputPane, setShowOutputPane] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [routePath, setRoutePath] = useState("/");
  const [prettyPrint, setPrettyPrint] = useState(true);
  const [routeResponse, setRouteResponse] = useState("");
  const [routeStatus, setRouteStatus] = useState(null);

  const [socketConnected, setSocketConnected] = useState(false);
  const messageEndRef = useRef(null);
  const socketRef = useRef(null);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    async function loadProjectData() {
      try {
        const [projRes, usersRes] = await Promise.all([
          axios.get(`/api/projects/${projectId}`),
          axios.get("/api/users/all"),
        ]);

        if (!mounted) return;
        const proj = projRes.data.project;
        setProject(proj);
        setMessages(projRes.data.messages || []);
        setAllUsers(usersRes.data.users || []);

        const tree = proj.fileTree || {};
        setFileTree(tree);
        const files = Object.keys(tree);
        if (files.length > 0) {
          const initial = files.includes("app.js") ? "app.js" : files[0];
          setCurrentFile(initial);
          setOpenFiles([initial]);
        }
      } catch (err) {
        console.error("Failed to load project:", err);
        navigate("/");
      }
    }

    loadProjectData();

    const socket = initializeSocket(projectId);
    socketRef.current = socket;

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));

    socket.on("project-message", (incoming) => {
      setMessages((prev) => [...prev, incoming]);
      if (incoming.fileTree && typeof incoming.fileTree === "object") {
        setFileTree((prev) => ({ ...prev, ...incoming.fileTree }));
        const newKeys = Object.keys(incoming.fileTree);
        if (newKeys.length > 0) {
          setOpenFiles((prev) => Array.from(new Set([...prev, ...newKeys])));
          setCurrentFile(newKeys[0]);
        }
      }
    });

    socket.on("file-tree-update", (data) => {
      if (data?.fileTree) {
        setFileTree(data.fileTree);
      }
    });

    return () => {
      mounted = false;
      disconnectSocket();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [projectId, navigate]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = (customText = null) => {
    const text = (customText !== null ? customText : messageInput).trim();
    if (!text) return;

    const localMsg = {
      _id: `local-${Date.now()}`,
      senderId: user?._id || user?.id,
      senderEmail: user?.email,
      isAI: false,
      message: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, localMsg]);
    socketRef.current?.emit("project-message", { message: text });
    if (customText === null) setMessageInput("");
  };

  const handleOpenFile = (fileName) => {
    setCurrentFile(fileName);
    setOpenFiles((prev) => (prev.includes(fileName) ? prev : [...prev, fileName]));
  };

  const handleCloseTab = (e, fileName) => {
    e.stopPropagation();
    const remaining = openFiles.filter((f) => f !== fileName);
    setOpenFiles(remaining);
    if (currentFile === fileName) {
      setCurrentFile(remaining[0] || null);
    }
  };

  const persistFileTree = (updatedTree) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      axios.put(`/api/projects/${projectId}/file-tree`, { fileTree: updatedTree }).catch(() => {});
      socketRef.current?.emit("file-tree-update", { fileTree: updatedTree });
    }, 500);
  };

  const handleCodeChange = (newCode) => {
    if (!currentFile) return;
    const updatedTree = {
      ...fileTree,
      [currentFile]: {
        file: { contents: newCode },
      },
    };
    setFileTree(updatedTree);
    persistFileTree(updatedTree);
  };

  const handleCreateFile = (e) => {
    e.preventDefault();
    const cleaned = newFileName.trim();
    if (!cleaned) return;
    const updatedTree = {
      ...fileTree,
      [cleaned]: {
        file: { contents: cleaned.endsWith(".py") ? 'print("Hello from Python!")\n' : "// New file\n" },
      },
    };
    setFileTree(updatedTree);
    setOpenFiles((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setCurrentFile(cleaned);
    setNewFileName("");
    setIsNewFileOpen(false);
    persistFileTree(updatedTree);
  };

  const fetchPreviewRoute = async (targetRoute = routePath) => {
    const cleanRoute = targetRoute.startsWith("/") ? targetRoute : `/${targetRoute}`;
    setRoutePath(cleanRoute);
    try {
      const res = await axios.get(`/api/code/proxy/${projectId}${cleanRoute}`, {
        transformResponse: [(data) => data],
      });
      setRouteStatus(res.status);
      setRouteResponse(res.data);
    } catch (err) {
      setRouteStatus(err.response?.status || 502);
      setRouteResponse(err.response?.data || err.message);
    }
  };

  const resolveRunnableEntry = () => {
    if (currentFile && !currentFile.endsWith(".json") && fileTree[currentFile]) {
      return currentFile;
    }
    const files = Object.keys(fileTree);
    if (files.includes("app.js")) return "app.js";
    return files.find((f) => f.endsWith(".js") || f.endsWith(".py")) || files[0] || "app.js";
  };

  const handleRunCode = async () => {
    const entryFile = resolveRunnableEntry();
    if (!fileTree[entryFile]) return;

    if (currentFile !== entryFile) {
      handleOpenFile(entryFile);
    }

    setIsRunning(true);
    setShowOutputPane(true);
    const activeCode = fileTree[entryFile]?.file?.contents || "";
    const language = entryFile.endsWith(".py") ? "python" : "javascript";

    try {
      const res = await axios.post("/api/code/run", {
        projectId,
        code: activeCode,
        fileTree,
        language,
        entryFile,
      });

      setExecResult(res.data);
      if (res.data.isServer) {
        await fetchPreviewRoute(routePath || "/");
      }
    } catch (err) {
      setExecResult({
        status: "error",
        output: err.response?.data?.message || err.message,
        isServer: false,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleStopServer = async () => {
    await axios.post(`/api/code/stop/${projectId}`).catch(() => {});
    setExecResult((prev) =>
      prev ? { ...prev, isServer: false, output: `${prev.output}\n[Server stopped]` } : null
    );
  };

  const handleAddCollaborators = async () => {
    if (selectedUserIds.size === 0) {
      setIsAddModalOpen(false);
      return;
    }
    try {
      const res = await axios.put("/api/projects/add-user", {
        projectId,
        users: Array.from(selectedUserIds),
      });
      setProject(res.data.project);
      setSelectedUserIds(new Set());
      setIsAddModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add collaborators");
    }
  };

  const formatPreviewBody = () => {
    if (!routeResponse) return "";
    if (!prettyPrint) return String(routeResponse);
    try {
      const parsed = JSON.parse(routeResponse);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return String(routeResponse);
    }
  };

  const toggleUserSelection = (id) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeCode = currentFile ? fileTree[currentFile]?.file?.contents ?? "" : "";
  const lineCount = activeCode.split("\n").length;
  const existingMemberIds = new Set((project?.users || []).map((u) => String(u._id || u)));

  return (
    <div className="h-screen w-screen flex flex-col md:flex-row overflow-hidden bg-[#cfd8e3]">
      {/* LEFT PANEL: Chat & Collaborators (matches Pages 48-55) */}
      <section className="relative flex flex-col w-full md:w-[360px] lg:w-[390px] h-[45vh] md:h-full bg-[#c5d0dc] border-r border-slate-400/60 shrink-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-4 py-3 bg-[#9aa7b8] text-slate-900">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/")}
              title="Back to Dashboard"
              className="p-1 rounded hover:bg-slate-400/40 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 text-sm font-medium hover:text-black transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add collaborator</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              title={socketConnected ? "Real-time socket connected" : "Connecting..."}
              className={`w-2 h-2 rounded-full ${
                socketConnected ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <button
              onClick={() => setIsCollaboratorDrawerOpen((v) => !v)}
              title="List of Collaborators"
              className="p-1.5 rounded hover:bg-slate-400/40 transition"
            >
              <Users className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Project Subtitle */}
        <div className="px-4 py-1.5 bg-slate-300/70 border-b border-slate-400/40 flex items-center justify-between text-[11px] text-slate-700">
          <span className="font-semibold capitalize truncate">
            Project: {project?.name || "..."}
          </span>
          <button
            onClick={() =>
              setMessageInput((prev) =>
                /@(alvira|ai)\b/i.test(prev) ? prev : `@alvira ${prev}`
              )
            }
            className="inline-flex items-center gap-1 bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] hover:bg-black"
          >
            <Sparkles className="w-3 h-3 text-emerald-400" />
            @alvira
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {messages.length === 0 && (
            <div className="text-center text-xs text-slate-600 mt-8 px-4">
              Start chatting with collaborators or type <code>@alvira</code> to generate &amp; debug code!
            </div>
          )}

          {messages.map((msg, idx) => {
            const isMine =
              !msg.isAI &&
              String(msg.senderId) === String(user?._id || user?.id);

            if (msg.isAI) {
              return (
                <div key={msg._id || idx} className="flex flex-col items-start">
                  <div className="max-w-[92%] rounded-lg bg-[#0d1117] text-slate-100 px-3.5 py-2.5 shadow-sm">
                    <span className="block text-[10px] font-semibold text-emerald-400 mb-1">
                      Alvira
                    </span>
                    <div className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {msg.message}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg._id || idx}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <div className="max-w-[82%] rounded-lg bg-slate-50 px-3 py-2 shadow-xs border border-slate-300/60">
                  <span className="block text-[10px] text-slate-500 mb-0.5">
                    {msg.senderEmail || "User"}
                  </span>
                  <p className="text-sm text-slate-900 whitespace-pre-wrap break-words">
                    {msg.message}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messageEndRef} />
        </div>

        {/* Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center bg-[#d9e1ea] border-t border-slate-400/50"
        >
          <input
            type="text"
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            placeholder="Enter message (use @alvira or @ai)"
            className="flex-1 bg-transparent px-4 py-3 text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            title="Send message"
            className="px-4 py-3 bg-[#9aa7b8] hover:bg-slate-500 text-slate-900 hover:text-white transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Collaborators Slide-over Drawer (matches Page 50) */}
        {isCollaboratorDrawerOpen && (
          <div className="absolute inset-0 bg-[#dfe6ee] z-20 flex flex-col">
            <header className="flex items-center justify-between px-4 py-3 bg-[#9aa7b8] text-slate-900">
              <span className="font-semibold text-sm">Collaborators ({project?.users?.length || 0})</span>
              <button
                onClick={() => setIsCollaboratorDrawerOpen(false)}
                className="p-1 rounded hover:bg-slate-400/40"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {(project?.users || []).map((member) => (
                <div
                  key={member._id}
                  className="flex items-center gap-3 p-2.5 rounded-md bg-white/80 border border-slate-300"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-700 text-white flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{member.email}</p>
                    <p className="text-[11px] text-slate-500">{member.username}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* RIGHT WORKSPACE: File Explorer + Code Editor + Execution Output (matches Pages 54-63) */}
      <section className="flex-1 flex h-[55vh] md:h-full min-w-0">
        {/* File Explorer Sidebar */}
        <aside className="w-44 md:w-52 bg-[#a8b5c4] border-r border-slate-500/40 flex flex-col shrink-0">
          <div className="px-3 py-2.5 flex items-center justify-between bg-[#7f8e9f] text-slate-950 text-xs font-semibold">
            <span>Files</span>
            <button
              onClick={() => setIsNewFileOpen((v) => !v)}
              title="Create new file"
              className="p-0.5 rounded hover:bg-slate-600/30"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {isNewFileOpen && (
            <form onSubmit={handleCreateFile} className="p-2 bg-slate-200 border-b border-slate-400">
              <input
                type="text"
                autoFocus
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="e.g. utils.js"
                className="w-full px-2 py-1 text-xs rounded border border-slate-400 focus:outline-none"
              />
            </form>
          )}

          <div className="flex-1 overflow-y-auto">
            {Object.keys(fileTree).map((fileName) => {
              const isActive = currentFile === fileName;
              return (
                <button
                  key={fileName}
                  onClick={() => handleOpenFile(fileName)}
                  className={`w-full text-left px-3 py-2.5 text-sm font-medium flex items-center gap-2 transition ${
                    isActive
                      ? "bg-[#7f8e9f] text-slate-950 font-semibold"
                      : "text-slate-900 hover:bg-slate-400/50"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{fileName}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Code Editor Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#282c34]">
          {/* Editor Top Tab Bar & Run Button */}
          <div className="flex items-center justify-between bg-[#cfd8e3] border-b border-slate-400/60 min-h-[40px]">
            <div className="flex items-center overflow-x-auto">
              {openFiles.map((fileName) => (
                <div
                  key={fileName}
                  onClick={() => setCurrentFile(fileName)}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold cursor-pointer border-r border-slate-400/50 ${
                    currentFile === fileName
                      ? "bg-[#b0bcc9] text-slate-950"
                      : "bg-[#cfd8e3] text-slate-700 hover:bg-slate-300"
                  }`}
                >
                  <span>{fileName}</span>
                  <button
                    onClick={(e) => handleCloseTab(e, fileName)}
                    className="hover:text-red-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1 shrink-0">
              <button
                onClick={() => {
                  const target = currentFile || resolveRunnableEntry();
                  sendMessage(`@alvira review and optimize ${target}`);
                }}
                title="Ask Alvira to review or optimize current file"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-800 text-white hover:bg-black transition"
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                Ask Alvira
              </button>

              {execResult && (
                <button
                  onClick={() => setShowOutputPane((v) => !v)}
                  title="Toggle Execution Output Panel"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-700 text-white hover:bg-slate-800 transition"
                >
                  <Terminal className="w-3 h-3" />
                  {showOutputPane ? "Hide Output" : "Output"}
                </button>
              )}

              {execResult?.isServer && (
                <button
                  onClick={handleStopServer}
                  title="Stop running server"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop
                </button>
              )}

              <button
                onClick={handleRunCode}
                disabled={isRunning || Object.keys(fileTree).length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-60"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>{isRunning ? "Running" : "Run"}</span>
              </button>
            </div>
          </div>

          {/* Code Editor Surface */}
          {currentFile ? (
            <div className="flex-1 flex overflow-hidden font-mono text-sm">
              <div className="py-3 px-2.5 bg-[#21252b] text-slate-500 text-right select-none text-xs leading-6 overflow-hidden">
                {Array.from({ length: lineCount }, (_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                value={activeCode}
                onChange={(e) => handleCodeChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Tab") {
                    e.preventDefault();
                    const start = e.target.selectionStart;
                    const end = e.target.selectionEnd;
                    const next = `${activeCode.substring(0, start)}  ${activeCode.substring(end)}`;
                    handleCodeChange(next);
                    requestAnimationFrame(() => {
                      e.target.selectionStart = e.target.selectionEnd = start + 2;
                    });
                  }
                }}
                spellCheck={false}
                className="flex-1 bg-[#282c34] text-slate-100 p-3 leading-6 resize-none focus:outline-none overflow-auto"
              />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
              Select a file from the explorer to start coding.
            </div>
          )}
        </div>

        {/* Execution Output Area (matches Pages 59-63) */}
        {showOutputPane && (
          <aside className="w-72 lg:w-96 bg-white border-l border-slate-400 flex flex-col shrink-0">
            {execResult?.isServer ? (
              <>
                <div className="bg-slate-200 px-2.5 py-1.5 border-b border-slate-300 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={routePath}
                    onChange={(e) => setRoutePath(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") fetchPreviewRoute(routePath);
                    }}
                    placeholder="/api/data"
                    className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 font-mono focus:outline-none"
                  />
                  <button
                    onClick={() => fetchPreviewRoute(routePath)}
                    className="px-2 py-1 text-xs font-semibold bg-slate-800 text-white rounded hover:bg-black"
                  >
                    Go
                  </button>
                  <button
                    onClick={() => setShowOutputPane(false)}
                    className="p-1 text-slate-600 hover:text-black"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick route buttons + Pretty-print toggle (matches Page 62-63) */}
                <div className="bg-slate-900 text-slate-200 px-3 py-1.5 flex items-center justify-between text-[11px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <span>Pretty-print</span>
                    <input
                      type="checkbox"
                      checked={prettyPrint}
                      onChange={(e) => setPrettyPrint(e.target.checked)}
                    />
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => fetchPreviewRoute("/")}
                      className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600"
                    >
                      /
                    </button>
                    <button
                      onClick={() => fetchPreviewRoute("/api/data")}
                      className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600"
                    >
                      /api/data
                    </button>
                    {routeStatus && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                        {routeStatus}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 bg-[#1e1e1e] text-slate-100 p-3 font-mono text-xs overflow-auto whitespace-pre-wrap">
                  {formatPreviewBody()}
                </div>

                <div className="bg-slate-950 text-emerald-400 px-3 py-2 text-[11px] font-mono border-t border-slate-800 max-h-24 overflow-y-auto">
                  {execResult.output}
                </div>
              </>
            ) : (
              <>
                <div className="bg-slate-200 px-3 py-2 border-b border-slate-300 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    Execution Output
                  </span>
                  <button
                    onClick={() => setShowOutputPane(false)}
                    className="p-0.5 text-slate-600 hover:text-black"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 bg-[#1e1e1e] p-3 font-mono text-xs overflow-auto whitespace-pre-wrap">
                  {isRunning ? (
                    <span className="text-slate-400">Executing code...</span>
                  ) : execResult?.status === "error" ? (
                    <div className="space-y-3">
                      <div className="text-red-400">{execResult.output}</div>
                      <button
                        onClick={() =>
                          sendMessage(
                            `@alvira debug this error in ${currentFile}:\n${execResult.output}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-emerald-600 text-white text-xs font-sans font-semibold hover:bg-emerald-700"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Ask Alvira to Fix Error
                      </button>
                    </div>
                  ) : (
                    <span className="text-emerald-300">{execResult?.output}</span>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </section>

      {/* Add Collaborator Modal: "Select a User" (matches Page 49) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/55 flex items-center justify-center z-50 px-4">
          <div className="w-full max-w-sm bg-[#8d99ae] rounded-xl shadow-xl p-6">
            <h2 className="text-lg font-bold text-slate-950 mb-4">Select a User</h2>

            <div className="space-y-2 max-h-60 overflow-y-auto mb-5">
              {allUsers
                .filter((u) => !existingMemberIds.has(String(u._id)))
                .map((u) => {
                  const isSelected = selectedUserIds.has(u._id);
                  return (
                    <button
                      key={u._id}
                      type="button"
                      onClick={() => toggleUserSelection(u._id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-sm text-left transition ${
                        isSelected
                          ? "bg-slate-400 text-slate-950 font-semibold"
                          : "bg-slate-200 text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      <span className="truncate">{u.email}</span>
                      {isSelected && <Check className="w-4 h-4 text-slate-900 shrink-0" />}
                    </button>
                  );
                })}

              {allUsers.filter((u) => !existingMemberIds.has(String(u._id))).length === 0 && (
                <p className="text-xs text-slate-800">All registered users are already collaborators.</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedUserIds(new Set());
                  setIsAddModalOpen(false);
                }}
                className="px-4 py-2 rounded-md bg-black text-white text-xs font-semibold hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCollaborators}
                className="px-4 py-2 rounded-md bg-black text-white text-xs font-semibold hover:bg-slate-800"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
