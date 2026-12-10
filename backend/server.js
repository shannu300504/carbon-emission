require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./database");

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const MAX_PAGE_LIMIT = 200;
const DEFAULT_PAGE_LIMIT = 50;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (health checks, curl, server-to-server) with no Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  })
);

app.use(express.json({ limit: "1mb" }));

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// Health check for load balancers / Render
app.get("/health", (req, res) => {
  db.get("SELECT 1 AS ok", [], (err) => {
    if (err) {
      console.error("Health check DB error:", err.message);
      return res.status(503).json({ status: "unhealthy", database: "disconnected" });
    }
    return res.status(200).json({ status: "healthy", database: "connected" });
  });
});

app.get("/", (req, res) => {
  res.status(200).json({ status: "ok", message: "Backend API is running" });
});

// CREATE user
app.post("/users", (req, res, next) => {
  const rawName = req.body?.name;
  const rawEmail = req.body?.email;

  if (typeof rawName !== "string" || !rawName.trim()) {
    return res.status(400).json({ error: "Name is required and must be a non-empty string" });
  }
  if (!isValidEmail(rawEmail)) {
    return res.status(400).json({ error: "A valid email address is required" });
  }

  const name = rawName.trim();
  const email = rawEmail.trim().toLowerCase();

  db.run(
    "INSERT INTO users (name, email) VALUES (?, ?)",
    [name, email],
    function (err) {
      if (err) {
        if (err.code === "SQLITE_CONSTRAINT") {
          return res.status(409).json({ error: "A user with this email already exists" });
        }
        return next(err);
      }

      return res.status(201).json({
        id: this.lastID,
        name,
        email,
      });
    }
  );
});

// READ users (paginated)
app.get("/users", (req, res, next) => {
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : DEFAULT_PAGE_LIMIT;
  const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;

  if (
    !Number.isInteger(limit) ||
    !Number.isInteger(offset) ||
    limit < 1 ||
    limit > MAX_PAGE_LIMIT ||
    offset < 0
  ) {
    return res.status(400).json({
      error: `limit must be an integer between 1 and ${MAX_PAGE_LIMIT}, and offset must be an integer greater than or equal to 0`,
    });
  }

  db.get("SELECT COUNT(*) AS total FROM users", [], (countErr, countRow) => {
    if (countErr) {
      return next(countErr);
    }

    db.all(
      "SELECT id, name, email FROM users ORDER BY id DESC LIMIT ? OFFSET ?",
      [limit, offset],
      (err, rows) => {
        if (err) {
          return next(err);
        }

        return res.status(200).json({
          items: rows,
          limit,
          offset,
          total_count: countRow ? countRow.total : 0,
        });
      }
    );
  });
});

// Handle malformed JSON bodies cleanly
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed by CORS policy" });
  }
  return next(err);
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on port ${PORT}`);
});

// Graceful shutdown for hosting platforms (Render, Docker, etc.)
function shutdown(signal) {
  console.log(`${signal} received. Closing HTTP server...`);
  server.close(() => {
    if (typeof db.close === "function") {
      db.close(() => {
        console.log("Database connection closed.");
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));    