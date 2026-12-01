const mongoose = require("mongoose");

const executionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project",
    default: null,
  },
  code: {
    type: String,
    required: true,
  },
  language: {
    type: String,
    default: "javascript",
  },
  output: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ["success", "error"],
    default: "success",
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Execution", executionSchema);
