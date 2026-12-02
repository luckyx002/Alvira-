# Alvira — AI Agent Chat Application

**Author / Team Lead:** Lucky Verma  
**Stack:** MERN (MongoDB, Express.js, React.js, Node.js) + Tailwind CSS + Socket.io + Google Gemini API

## Features
- **User Authentication & Security**: Signup, Login, JWT authentication, bcryptjs password hashing, role-based project deletion, email verification/password reset via Nodemailer, and API rate limiting.
- **Project & Collaborator Management**: Create projects, invite registered collaborators, view collaborator lists, and manage project files.
- **Real-Time Chat & Alvira AI Agent (`@alvira` / `@ai`)**: Live WebSocket messaging via Socket.io and **Alvira**, an AI coding assistant powered by Google Gemini API (`gemini-3-flash-preview` with automatic model & offline fallback).
- **In-App Code Editor & Execution**: Edit files with live persistence and click **Run** to execute JavaScript/Python snippets or launch Express servers with an integrated route preview (`/` & `/api/data`, JSON pretty-print).
- **User Profile Management**: Update profile details, change password, and inspect AI interaction & execution history.

## Local Quick Start
1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure `backend/.env` (optional: add `MONGO_URI` and `GEMINI_API_KEY`; without `MONGO_URI`, an in-memory MongoDB server starts automatically with seeded demo accounts).
3. Run backend & frontend in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
4. Open `http://localhost:5173` and sign in with demo account `lucky.verma@gmail.com` / `password123` or create a new account.

## Hosting on Vercel (Frontend) + Render (Backend)
1. **Backend (Render)**:
   - Push this repo to GitHub (`.gitignore` protects `.env` from being committed).
   - Create a Web Service on [Render](https://render.com) pointing to `backend/` (or use `render.yaml`).
   - Set environment variables: `MONGO_URI` (MongoDB Atlas connection string), `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3-flash-preview`, and `CLIENT_URL=https://your-app.vercel.app`.
2. **Frontend (Vercel)**:
   - Import the repo in [Vercel](https://vercel.com) and set **Root Directory** to `frontend`.
   - Framework Preset: **Vite** (`frontend/vercel.json` handles SPA routing).
   - Add environment variable: `VITE_API_URL=https://your-backend.onrender.com`.
   - Deploy!

## Run Tests
```bash
npm test
```
