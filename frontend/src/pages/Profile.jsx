import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Bot, Terminal } from "lucide-react";
import axios from "../config/axios";
import { useUser } from "../context/UserContext";

export default function Profile() {
  const { user, setUser } = useUser();
  const navigate = useNavigate();

  const [username, setUsername] = useState(user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [status, setStatus] = useState("");
  const [aiHistory, setAiHistory] = useState([]);
  const [executions, setExecutions] = useState([]);

  useEffect(() => {
    axios.get("/api/users/profile").then((res) => {
      const u = res.data.user;
      setUsername(u.username || "");
      setBio(u.bio || "");
      setAiHistory(res.data.aiHistory || []);
      setExecutions(res.data.executions || []);
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setStatus("");
    try {
      const payload = { username, bio };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await axios.put("/api/users/profile", payload);
      setUser(res.data.user);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setCurrentPassword("");
      setNewPassword("");
      setStatus("Profile updated successfully!");
    } catch (err) {
      setStatus(err.response?.data?.message || "Update failed");
    }
  };

  return (
    <div className="min-h-screen bg-[#cfd8e3] p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <button
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-black"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="bg-white rounded-xl shadow p-6">
          <h1 className="text-xl font-bold text-slate-900 mb-1">User Profile Management</h1>
          <p className="text-xs text-slate-500 mb-4">{user?.email} • Role: {user?.role}</p>

          {status && (
            <div className="mb-4 rounded bg-slate-100 border border-slate-300 px-3 py-2 text-sm text-slate-800">
              {status}
            </div>
          )}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell collaborators about yourself"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password (optional)
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password (optional)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-slate-800"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow p-5">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-3 text-sm">
              <Bot className="w-4 h-4 text-emerald-600" />
              Recent AI Interactions ({aiHistory.length})
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {aiHistory.length === 0 && (
                <p className="text-xs text-slate-500">No AI interactions yet.</p>
              )}
              {aiHistory.map((item) => (
                <div key={item._id} className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-semibold text-slate-800">{item.inputText}</p>
                  <p className="text-slate-600 mt-1 line-clamp-2">{item.response}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow p-5">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-3 text-sm">
              <Terminal className="w-4 h-4 text-blue-600" />
              Recent Code Executions ({executions.length})
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {executions.length === 0 && (
                <p className="text-xs text-slate-500">No code executions yet.</p>
              )}
              {executions.map((ex) => (
                <div key={ex._id} className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{ex.language}</span>
                    <span className={ex.status === "error" ? "text-red-600" : "text-emerald-600"}>
                      {ex.status}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 font-mono truncate">{ex.output}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
