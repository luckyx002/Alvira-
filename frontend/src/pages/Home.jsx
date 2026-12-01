import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link2, Users, X, Trash2, UserCircle, LogOut, Bot } from "lucide-react";
import axios from "../config/axios";
import { useUser } from "../context/UserContext";

export default function Home() {
  const [projects, setProjects] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const { user, logoutUser } = useUser();
  const navigate = useNavigate();

  const fetchProjects = async () => {
    try {
      const res = await axios.get("/api/projects/all");
      setProjects(res.data.projects || []);
    } catch (err) {
      console.error("Failed to fetch projects", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await axios.post("/api/projects/create", {
        name: projectName,
        description,
      });
      setProjects((prev) => [res.data.project, ...prev]);
      setProjectName("");
      setDescription("");
      setIsModalOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create project");
    }
  };

  const handleDeleteProject = async (e, projectId) => {
    e.stopPropagation();
    if (!window.confirm("Delete this project?")) return;
    try {
      await axios.delete(`/api/projects/${projectId}`);
      setProjects((prev) => prev.filter((p) => p._id !== projectId));
    } catch (err) {
      alert(err.response?.data?.message || "Only the project owner can delete this project");
    }
  };

  return (
    <div className="min-h-screen bg-[#cfd8e3] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white px-6 py-3.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-emerald-400" />
          <div>
            <h1 className="font-bold text-base leading-tight">AI Agent Chat Application</h1>
            <p className="text-[11px] text-slate-400">By Lucky Verma • MERN + Gemini AI</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/profile")}
            className="flex items-center gap-1.5 text-sm bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-md transition"
          >
            <UserCircle className="w-4 h-4 text-emerald-400" />
            <span>{user?.username || user?.email}</span>
          </button>
          <button
            onClick={() => {
              logoutUser();
              navigate("/login");
            }}
            className="flex items-center gap-1 text-sm bg-red-600/90 hover:bg-red-600 px-3 py-1.5 rounded-md transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Dashboard */}
      <main className="flex-1 p-6 md:p-10 max-w-6xl w-full mx-auto">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">Your Projects</h2>
          <p className="text-sm text-slate-600">
            Create a project, invite collaborators, chat with @ai, and run code in real time.
          </p>
        </div>

        {loading ? (
          <div className="text-slate-600 text-sm">Loading projects...</div>
        ) : (
          <div className="flex flex-wrap gap-4 items-stretch">
            {/* New Project Button Card (matches Page 45) */}
            <button
              onClick={() => setIsModalOpen(true)}
              className="min-w-[180px] px-5 py-4 bg-slate-100 hover:bg-white border border-slate-300 rounded-lg shadow-sm flex items-center justify-center gap-2.5 font-semibold text-slate-800 transition"
            >
              <span>New Project</span>
              <Link2 className="w-4 h-4 text-slate-700" />
            </button>

            {/* Project Cards */}
            {projects.map((project) => {
              const isOwner =
                String(project.owner?._id || project.owner) === String(user?._id || user?.id);
              return (
                <div
                  key={project._id}
                  onClick={() => navigate(`/project/${project._id}`, { state: { project } })}
                  className="min-w-[220px] max-w-xs px-5 py-4 bg-slate-100 hover:bg-white border border-slate-300 rounded-lg shadow-sm cursor-pointer transition flex flex-col justify-between group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-base capitalize">
                      {project.name}
                    </h3>
                    {isOwner && (
                      <button
                        onClick={(e) => handleDeleteProject(e, project._id)}
                        title="Delete project"
                        className="text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {project.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {project.description}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-slate-700 mt-3 font-medium">
                    <Users className="w-3.5 h-3.5" />
                    <span>Collaborators : {project.users?.length || 1}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Create New Project Modal (matches Page 47) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 px-4">
          <div className="w-full max-w-md bg-[#8d99ae] rounded-xl shadow-xl p-6 relative">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-950">New Project</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-800 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded bg-red-100 text-red-800 px-3 py-2 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-900 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Enter project name"
                  className="w-full rounded-md bg-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-900 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short project summary"
                  className="w-full rounded-md bg-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-black text-white font-semibold py-2.5 text-sm hover:bg-slate-900 transition"
              >
                Submit
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
