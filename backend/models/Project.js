const mongoose = require("mongoose");

const DEFAULT_FILE_TREE = {
  "app.js": {
    file: {
      contents: `const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

// Middleware to parse JSON request bodies
app.use(express.json());

// Basic route
app.get('/', (req, res) => {
  res.send('Hello, Express!');
});

// Example route with JSON response
app.get('/api/data', (req, res) => {
  res.json({ message: 'Data from the API' });
});

// Error handling middleware (must be defined last)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

// Start the server
app.listen(port, () => {
  console.log(\`Server is running on port \${port}\`);
});
`,
    },
  },
  "package.json": {
    file: {
      contents: `{
  "name": "express-server",
  "version": "1.0.0",
  "main": "app.js",
  "scripts": {
    "start": "node app.js"
  },
  "dependencies": {
    "express": "^4.21.2"
  }
}
`,
    },
  },
};

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    fileTree: {
      type: mongoose.Schema.Types.Mixed,
      default: () => JSON.parse(JSON.stringify(DEFAULT_FILE_TREE)),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);
module.exports.DEFAULT_FILE_TREE = DEFAULT_FILE_TREE;
