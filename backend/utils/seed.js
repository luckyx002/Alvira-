const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Project = require("../models/Project");
const Message = require("../models/Message");

/**
 * Seeds initial demo users and a sample project when the database is empty
 * so the dashboard and collaborator flows work immediately out of the box.
 */
async function seedInitialData() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash("password123", salt);

  const [lucky, testUser1, testUser2, testUser3, testUser4] = await User.insertMany([
    {
      username: "Lucky Verma",
      email: "lucky.verma@gmail.com",
      password: hashedPassword,
      role: "admin",
      bio: "Creator of AI Agent Chat Application",
      isVerified: true,
    },
    {
      username: "testuser",
      email: "testuser@gmail.com",
      password: hashedPassword,
      role: "user",
      bio: "Full-stack developer",
      isVerified: true,
    },
    {
      username: "testuser2",
      email: "testuser2@gmail.com",
      password: hashedPassword,
      role: "user",
      bio: "Backend engineer",
      isVerified: true,
    },
    {
      username: "testuser3",
      email: "testuser3@gmail.com",
      password: hashedPassword,
      role: "user",
      bio: "Frontend engineer",
      isVerified: true,
    },
    {
      username: "testuser4",
      email: "testuser4@gmail.com",
      password: hashedPassword,
      role: "user",
      bio: "QA & DevOps",
      isVerified: true,
    },
  ]);

  const project = await Project.create({
    name: "dummy project",
    description: "Collaborative Express API workspace powered by Gemini AI",
    owner: lucky._id,
    users: [lucky._id, testUser1._id, testUser2._id],
  });

  await Message.insertMany([
    {
      projectId: project._id,
      senderId: testUser1._id,
      senderEmail: testUser1.email,
      isAI: false,
      message: "hii from user1",
    },
    {
      projectId: project._id,
      senderId: testUser2._id,
      senderEmail: testUser2.email,
      isAI: false,
      message: "hii from user2",
    },
    {
      projectId: project._id,
      senderId: lucky._id,
      senderEmail: lucky.email,
      isAI: false,
      message: "@alvira create an express server in app.js and package.json file",
    },
    {
      projectId: project._id,
      senderId: null,
      senderEmail: "Alvira",
      isAI: true,
      message:
        "Hi, I'm Alvira! Here is your basic Express server setup with `app.js` and `package.json`. This setup includes basic error handling and middleware for parsing JSON request bodies. Click **Run** in the editor toolbar to start the server and test `/` or `/api/data`.",
      fileTree: project.fileTree,
    },
  ]);

  console.log("[Seed] Initial demo users & 'dummy project' created (password: password123)");
}

module.exports = { seedInitialData };
