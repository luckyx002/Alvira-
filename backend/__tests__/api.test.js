const request = require("supertest");
const app = require("../app");
const { connectDB, disconnectDB } = require("../config/db");

let authToken = "";
let userId = "";
let projectId = "";

beforeAll(async () => {
  process.env.MONGO_URI = "";
  process.env.GEMINI_API_KEY = "";
  await connectDB();
});

afterAll(async () => {
  await disconnectDB();
});

describe("Alvira (AI Agent Chat Application) - Backend Test Suite (Lucky Verma)", () => {
  test("TC-01: User should be able to register", async () => {
    const response = await request(app).post("/api/auth/signup").send({
      username: "LuckyVerma",
      email: "lucky.test@example.com",
      password: "password123",
    });

    expect(response.statusCode).toBe(201);
    expect(response.body.message).toBe("User registered successfully! Please verify your email.");
    expect(response.body.token).toBeDefined();
    userId = response.body.user._id;
  });

  test("TC-02: User logs in with correct credentials", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "lucky.test@example.com",
      password: "password123",
    });

    expect(response.statusCode).toBe(200);
    expect(response.body.token).toBeDefined();
    authToken = response.body.token;
  });

  test("TC-03: User logs in with incorrect password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "lucky.test@example.com",
      password: "wrongpassword",
    });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid credentials");
  });

  test("TC-04: Protected routes deny unauthorized requests", async () => {
    const response = await request(app).get("/api/projects/all");
    expect(response.statusCode).toBe(401);
  });

  test("Integration: User should be able to create a project and add collaborator", async () => {
    await request(app).post("/api/auth/signup").send({
      username: "CollabUser",
      email: "collab@example.com",
      password: "password123",
    });

    const createRes = await request(app)
      .post("/api/projects/create")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ projectName: "AI Chat Project" });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.project.name).toBe("ai chat project");
    projectId = createRes.body.project._id;

    const collabRes = await request(app)
      .put("/api/projects/add-user")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ projectId, collaboratorEmail: "collab@example.com" });

    expect(collabRes.statusCode).toBe(200);
    expect(collabRes.body.project.users.length).toBe(2);
  });

  test("TC-05 & TC-06: AI should respond to user query and reject invalid empty request", async () => {
    const validRes = await request(app)
      .post("/api/chat/ai")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ message: "create an express server in app.js and package.json file", projectId });

    expect(validRes.statusCode).toBe(200);
    expect(validRes.body.response).toBeDefined();
    expect(validRes.body.response.fileTree["app.js"]).toBeDefined();

    const newFileRes = await request(app)
      .post("/api/chat/ai")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ message: "@alvira new file create", projectId });

    expect(newFileRes.statusCode).toBe(200);
    expect(newFileRes.body.response.fileTree["newFile.js"]).toBeDefined();

    const invalidRes = await request(app)
      .post("/api/chat/ai")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ message: "" });

    expect(invalidRes.statusCode).toBe(400);
  });

  test("TC-09: User runs JavaScript code and receives output", async () => {
    const runRes = await request(app)
      .post("/api/code/run")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        code: 'console.log("Hello from Lucky Verma AI Agent!");',
        language: "javascript",
      });

    expect(runRes.statusCode).toBe(200);
    expect(runRes.body.status).toBe("success");
    expect(runRes.body.output).toContain("Hello from Lucky Verma AI Agent!");
  });

  test("TC-10: Error handling when running invalid code", async () => {
    const runRes = await request(app)
      .post("/api/code/run")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        code: "throw new Error('Intentional test error');",
        language: "javascript",
      });

    expect(runRes.statusCode).toBe(200);
    expect(runRes.body.status).toBe("error");
    expect(runRes.body.output).toContain("Intentional test error");
  });

  test("Express project server execution and live route proxy (/ and /api/data)", async () => {
    const runRes = await request(app)
      .post("/api/code/run")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        projectId,
        entryFile: "app.js",
        language: "javascript",
      });

    expect(runRes.statusCode).toBe(200);
    expect(runRes.body.status).toBe("success");
    expect(runRes.body.isServer).toBe(true);

    const rootRes = await request(app).get(`/api/code/proxy/${projectId}/`);
    expect(rootRes.statusCode).toBe(200);
    expect(rootRes.text).toBe("Hello, Express!");

    const apiRes = await request(app).get(`/api/code/proxy/${projectId}/api/data`);
    expect(apiRes.statusCode).toBe(200);
    expect(apiRes.body).toEqual({ message: "Data from the API" });

    const stopRes = await request(app)
      .post(`/api/code/stop/${projectId}`)
      .set("Authorization", `Bearer ${authToken}`);
    expect(stopRes.statusCode).toBe(200);
  });
});
