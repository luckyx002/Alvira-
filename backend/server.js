require("dotenv").config();
const http = require("http");
const app = require("./app");
const { connectDB } = require("./config/db");
const { initSocket } = require("./socket");
const { seedInitialData } = require("./utils/seed");

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDB();
  await seedInitialData();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(PORT, () => {
    console.log(`[Server] AI Agent Chat Application (by Lucky Verma) running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
