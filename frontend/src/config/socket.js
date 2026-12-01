import { io } from "socket.io-client";

let socketInstance = null;

export function initializeSocket(projectId) {
  if (socketInstance) {
    socketInstance.disconnect();
  }

  const baseUrl = import.meta.env.VITE_API_URL || undefined;
  socketInstance = io(baseUrl, {
    auth: {
      token: localStorage.getItem("token"),
    },
    query: {
      projectId,
    },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getSocket() {
  return socketInstance;
}
