import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "../config/axios";
import { useUser } from "../context/UserContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { loginUser } = useUser();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await axios.post("/api/auth/login", { email, password });
      loginUser(res.data.token, res.data.user);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Invalid credentials");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail) => {
    setError("");
    setSubmitting(true);
    try {
      const res = await axios.post("/api/auth/login", {
        email: demoEmail,
        password: "password123",
      });
      loginUser(res.data.token, res.data.user);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Demo login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#cfd8e3] px-4">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          AI Agent Chat Application
        </h1>
        <p className="text-xs text-slate-600 mt-1">Developed by Lucky Verma</p>
      </div>

      <div className="w-full max-w-md bg-[#8d99ae]/90 backdrop-blur rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-center text-slate-950 mb-6">Login</h2>

        {error && (
          <div className="mb-4 rounded-md bg-red-100 border border-red-300 text-red-800 px-3 py-2 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-md bg-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-md bg-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-black text-white font-semibold py-2.5 text-sm hover:bg-slate-900 transition disabled:opacity-60"
          >
            {submitting ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-900 mt-5">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="text-red-700 font-semibold hover:underline">
            Create one
          </Link>
        </p>

        <div className="mt-5 pt-4 border-t border-slate-700/25">
          <p className="text-[11px] text-slate-800 text-center mb-2 font-medium">
            Quick Demo Accounts (password: password123)
          </p>
          <div className="flex gap-2 justify-center flex-wrap">
            <button
              type="button"
              onClick={() => handleDemoLogin("lucky.verma@gmail.com")}
              className="text-xs px-2.5 py-1 rounded bg-slate-900/80 text-white hover:bg-black transition"
            >
              Lucky Verma
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("testuser@gmail.com")}
              className="text-xs px-2.5 py-1 rounded bg-slate-200 text-slate-900 hover:bg-white transition"
            >
              testuser@gmail.com
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
