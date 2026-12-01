import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { UserProvider } from "./context/UserContext";
import UserAuth from "./components/UserAuth";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Project from "./pages/Project";
import Profile from "./pages/Profile";

export default function App() {
  return (
    <UserProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/"
            element={
              <UserAuth>
                <Home />
              </UserAuth>
            }
          />
          <Route
            path="/project/:projectId"
            element={
              <UserAuth>
                <Project />
              </UserAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <UserAuth>
                <Profile />
              </UserAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </UserProvider>
  );
}
