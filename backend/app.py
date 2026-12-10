import logging
import math
import os
import sqlite3
from contextlib import contextmanager
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
)
logger = logging.getLogger("carbon_api")

EMISSION_FACTORS = {
    "Car": 0.21,
    "Bike": 0.05,
    "Electricity": 0.82,
}
DEFAULT_FACTOR = 0.1
MAX_PAGE_LIMIT = 200
DEFAULT_PAGE_LIMIT = 50


def get_db_path() -> str:
    """Resolves a safe database path and ensures its parent directory exists."""
    base_dir = os.path.dirname(os.path.abspath(__file__))
    relative_db_path = os.getenv("DB_PATH", "data/carbon.db")
    full_path = os.path.abspath(os.path.join(base_dir, relative_db_path))
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    return full_path


@contextmanager
def get_db():
    """
    Context manager for SQLite connections with busy timeout and safe transaction handling.
    """
    conn = sqlite3.connect(
        get_db_path(),
        timeout=15.0,
        isolation_level=None,  # Explicit transaction control below
    )
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute("BEGIN;")
        yield conn
        conn.execute("COMMIT;")
    except Exception:
        try:
            conn.execute("ROLLBACK;")
        except sqlite3.Error:
            pass
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Initializes schema and indexes safely on startup."""
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS activities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                activity TEXT NOT NULL,
                value REAL NOT NULL CHECK(value >= 0),
                emission REAL NOT NULL CHECK(emission >= 0),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_activities_created_at
            ON activities (created_at DESC, id DESC)
            """
        )
    logger.info("Database ready at %s", get_db_path())


def parse_positive_float(raw_value) -> float | None:
    """Converts finite non-negative numbers safely, rejecting booleans, NaN, and Inf."""
    if isinstance(raw_value, bool) or raw_value is None:
        return None
    try:
        num = float(raw_value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(num) or num < 0:
        return None
    return num


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = int(os.getenv("MAX_CONTENT_BYTES", 1024 * 1024))  # 1 MB

    raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
    allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    CORS(
        app,
        resources={
            r"/*": {
                "origins": allowed_origins,
                "methods": ["GET", "POST", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type"],
            }
        },
    )

    init_db()

    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({"error": "Bad request"}), 400

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(413)
    def payload_too_large(error):
        return jsonify({"error": "Request payload too large"}), 413

    @app.errorhandler(sqlite3.OperationalError)
    def db_operational_error(error):
        logger.error("SQLite operational error: %s", error)
        return jsonify({"error": "Database temporarily busy, please retry"}), 503

    @app.errorhandler(500)
    def internal_error(error):
        logger.exception("Unhandled server error")
        return jsonify({"error": "Internal server error"}), 500

    @app.route("/health", methods=["GET"])
    def health_check():
        try:
            with get_db() as conn:
                conn.execute("SELECT 1").fetchone()
            return jsonify({"status": "healthy", "database": "connected"}), 200
        except sqlite3.Error as exc:
            logger.error("Health check failed: %s", exc)
            return jsonify({"status": "unhealthy", "database": "disconnected"}), 503

    @app.route("/add", methods=["POST"])
    def add_activity():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"error": "Request body must be a JSON object"}), 400

        raw_activity = data.get("activity")
        if not isinstance(raw_activity, str) or not raw_activity.strip():
            return jsonify({"error": "Activity must be a non-empty string"}), 400

        value = parse_positive_float(data.get("value"))
        if value is None:
            return jsonify({"error": "Value must be a finite non-negative number"}), 400

        activity = raw_activity.strip().capitalize()
        factor = EMISSION_FACTORS.get(activity, DEFAULT_FACTOR)
        emission = round(value * factor, 4)

        with get_db() as conn:
            cursor = conn.execute(
                "INSERT INTO activities (activity, value, emission) VALUES (?, ?, ?)",
                (activity, value, emission),
            )
            new_id = cursor.lastrowid
            row = conn.execute(
                "SELECT id, activity, value, emission, created_at FROM activities WHERE id = ?",
                (new_id,),
            ).fetchone()

        logger.info("Created activity id=%s activity=%s value=%s", new_id, activity, value)
        return jsonify(dict(row)), 201

    @app.route("/activities", methods=["GET"])
    def get_activities():
        try:
            limit = int(request.args.get("limit", DEFAULT_PAGE_LIMIT))
            offset = int(request.args.get("offset", 0))
        except ValueError:
            return jsonify({"error": "limit and offset must be integers"}), 400

        if limit < 1 or limit > MAX_PAGE_LIMIT or offset < 0:
            return jsonify({
                "error": f"limit must be between 1 and {MAX_PAGE_LIMIT}, and offset must be greater than or equal to 0"
            }), 400

        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT id, activity, value, emission, created_at
                FROM activities
                ORDER BY id DESC
                LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()
            total_count = conn.execute("SELECT COUNT(*) AS cnt FROM activities").fetchone()["cnt"]

        return jsonify({
            "items": [dict(row) for row in rows],
            "limit": limit,
            "offset": offset,
            "total_count": total_count,
        }), 200

    @app.route("/total", methods=["GET"])
    def get_total():
        with get_db() as conn:
            result = conn.execute(
                "SELECT COALESCE(SUM(emission), 0) AS total FROM activities"
            ).fetchone()

        return jsonify({"total": round(float(result["total"]), 4)}), 200

    @app.route("/delete/<int:activity_id>", methods=["DELETE"])
    def delete_activity(activity_id: int):
        if activity_id <= 0:
            return jsonify({"error": "Invalid activity id"}), 400

        with get_db() as conn:
            cursor = conn.execute("DELETE FROM activities WHERE id = ?", (activity_id,))
            if cursor.rowcount == 0:
                return jsonify({"error": f"Activity with id {activity_id} not found"}), 404

        logger.info("Deleted activity id=%s", activity_id)
        return jsonify({"status": "success", "deleted_id": activity_id}), 200

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug_mode = os.getenv("FLASK_DEBUG", "False").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_mode)