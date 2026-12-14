from pathlib import Path
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from database import get_db_cursor
import os
from routes.subjects import subjects_bp
from routes.teachers import teachers_bp
from routes.classes import classes_bp

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
PUBLIC_DIR = PROJECT_DIR / "public"

load_dotenv(BASE_DIR / ".env")

app = Flask(__name__, static_folder=str(PUBLIC_DIR), static_url_path="")
CORS(app)
app.register_blueprint(subjects_bp, url_prefix="/api/subjects")
app.register_blueprint(teachers_bp, url_prefix="/api/teachers")
app.register_blueprint(classes_bp, url_prefix="/api/classes")

@app.get("/")
def index():
    return send_from_directory(PUBLIC_DIR, "index.html")


@app.get("/api")
def api_info():
    return jsonify({
        "message": "Study Schedule API на Flask работает"
    })


@app.get("/test-db")
def test_db():
    with get_db_cursor() as cursor:
        cursor.execute("SELECT NOW() AS current_time")
        result = cursor.fetchone()

    return jsonify({
        "success": True,
        "message": "Подключение к PostgreSQL успешно",
        "database_time": result["current_time"].isoformat()
    })


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=True
    )
