const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let memoryServer = null;

/**
 * Connect to MongoDB using MONGO_URI if configured, or fall back to an
 * in-memory MongoDB instance for local development and testing.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = process.env.MONGO_URI;
  if (!uri) {
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log(`[DB] Using in-memory MongoDB at ${uri}`);
  } else {
    console.log("[DB] Connecting to configured MONGO_URI...");
  }

  await mongoose.connect(uri);
  console.log("[DB] MongoDB connected");
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
