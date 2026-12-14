from flask import Blueprint, request, jsonify
from database import get_db_cursor

subjects_bp = Blueprint("subjects", __name__)


@subjects_bp.route("/", methods=["GET"])
def get_subjects():
    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT id, name, description
            FROM subjects
            ORDER BY name
        """)
        subjects = cursor.fetchall()

    return jsonify(subjects)


@subjects_bp.route("/", methods=["POST"])
def add_subject():
    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    description = data.get("description")

    if not name:
        return jsonify({"error": "Название предмета обязательно"}), 400

    with get_db_cursor() as cursor:
        cursor.execute("""
            INSERT INTO subjects (name, description)
            VALUES (%s, %s)
            RETURNING id, name, description
        """, (name, description))

        subject = cursor.fetchone()

    return jsonify(subject), 201
