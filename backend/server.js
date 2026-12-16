require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const pino = require("pino");
const db = require("./database");

const app = express();

// Trust reverse proxy headers (Render, Railway, Nginx, Cloudflare) so rate limiting uses real user IPs
app.set("trust proxy", 1);

const PORT = Number(process.env.PORT) || 5000;
const NODE_ENV = process.env.NODE_ENV || "development";
const MAX_PAGE_LIMIT = 200;
const DEFAULT_PAGE_LIMIT = 50;

const EMISSION_FACTORS = {
  Car: 0.21,
  Bike: 0.05,
  Electricity: 0.82,
};
const DEFAULT_FACTOR = 0.1;

// Structured JSON logger (pretty-printed in local dev, raw JSON in production)
const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  ...(NODE_ENV !== "production" && {
    transport: {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:standard" },
    },
  }),
});

// 1. Security HTTP Headers (protects against XSS, clickjacking, MIME sniffing)
app.use(helmet());

// 2. Strict CORS Policy
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  })
);

// 3. Body size limit (prevents large-payload memory attacks)
app.use(express.json({ limit: "100kb" }));

// 4. Rate Limiting (protects SQLite from traffic spikes & spam)
const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again in a minute" },
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 writes (POST/DELETE) per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many write requests, please slow down" },
});

app.use(generalLimiter);

// 5. Zod Validation Schemas
const addActivitySchema = z.object({
  activity: z
    .string({ required_error: "Activity is required", invalid_type_error: "Activity must be a string" })
    .trim()
    .min(1, "Activity must be a non-empty string")
    .max(100, "Activity name cannot exceed 100 characters"),
  value: z.coerce
    .number({ invalid_type_error: "Value must be a valid number" })
    .finite("Value must be a finite number")
    .nonnegative("Value must be 0 or greater")
    .max(1_000_000, "Value is unrealistically large"),
});

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
  offset: z.coerce.number().int().min(0).default(0),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive("Activity ID must be a positive integer"),
});

// Prepared SQL Statements
const healthStmt = db.prepare("SELECT 1 AS ok");
const insertActivityStmt = db.prepare(
  "INSERT INTO activities (activity, value, emission) VALUES (?, ?, ?)"
);
const getActivityByIdStmt = db.prepare(
  "SELECT id, activity, value, emission, created_at FROM activities WHERE id = ?"
);
const countActivitiesStmt = db.prepare("SELECT COUNT(*) AS cnt FROM activities");
const listActivitiesStmt = db.prepare(
  "SELECT id, activity, value, emission, created_at FROM activities ORDER BY id DESC LIMIT ? OFFSET ?"
);
const totalEmissionStmt = db.prepare(
  "SELECT COALESCE(SUM(emission), 0) AS total FROM activities"
);
const deleteActivityStmt = db.prepare("DELETE FROM activities WHERE id = ?");

const createActivityTx = db.transaction((activity, value, emission) => {
  const info = insertActivityStmt.run(activity, value, emission);
  return getActivityByIdStmt.get(info.lastInsertRowid);
});

function normalizeActivity(raw) {
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

// Health check
app.get("/health", (req, res) => {
  try {
    healthStmt.get();
    return res.status(200).json({ status: "healthy", database: "connected" });
  } catch (err) {
    logger.error({ err }, "Health check DB error");
    return res.status(503).json({ status: "unhealthy", database: "disconnected" });
  }
});

app.get("/", (req, res) => {
  res.status(200).json({ status: "ok", message: "Carbon Tracker API is running" });
});

// POST /add
app.post("/add", writeLimiter, (req, res) => {
  // Reject boolean values explicitly before Zod coerces true -> 1
  if (typeof req.body?.value === "boolean") {
    return res.status(400).json({ error: "Value must be a number, not a boolean" });
  }

  const parsed = addActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0].message,
      details: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }

  const activity = normalizeActivity(parsed.data.activity);
  const { value } = parsed.data;
  const factor = Object.prototype.hasOwnProperty.call(EMISSION_FACTORS, activity)
    ? EMISSION_FACTORS[activity]
    : DEFAULT_FACTOR;
  const emission = Number((value * factor).toFixed(4));

  const row = createActivityTx(activity, value, emission);
  logger.info({ id: row.id, activity, value, emission }, "Created activity");
  return res.status(201).json(row);
});

// GET /activities
app.get("/activities", (req, res) => {
  const parsed = paginationSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const { limit, offset } = parsed.data;
  const { cnt } = countActivitiesStmt.get();
  const rows = listActivitiesStmt.all(limit, offset);

  return res.status(200).json({
    items: rows,
    limit,
    offset,
    total_count: cnt,
  });
});

// GET /total
app.get("/total", (req, res) => {
  const { total } = totalEmissionStmt.get();
  return res.status(200).json({ total: Number(Number(total).toFixed(4)) });
});

// DELETE /delete/:id
app.delete("/delete/:id", writeLimiter, (req, res) => {
  const parsed = idParamSchema.safeParse(req.params);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const activityId = parsed.data.id;
  const info = deleteActivityStmt.run(activityId);

  if (info.changes === 0) {
    return res.status(404).json({ error: `Activity with id ${activityId} not found` });
  }

  logger.info({ id: activityId }, "Deleted activity");
  return res.status(200).json({ status: "success", deleted_id: activityId });
});

// Malformed JSON, CORS, and SQLite busy error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed by CORS policy" });
  }
  if (err && err.code === "SQLITE_BUSY") {
    logger.warn({ err }, "SQLite busy timeout reached");
    return res.status(503).json({ error: "Database temporarily busy, please retry" });
  }
  return next(err);
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Resource not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error({ err }, "Unhandled server error");
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  logger.info({ port: PORT, env: NODE_ENV }, "Carbon Tracker API listening");
});

function shutdown(signal) {
  logger.info({ signal }, "Shutdown signal received, closing server");
  server.close(() => {
    try {
      db.close();
      logger.info("Database connection closed");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error closing database");
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
