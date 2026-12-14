from flask import Blueprint, request, jsonify
from database import get_db_cursor

teachers_bp = Blueprint("teachers", __name__)


@teachers_bp.route("/", methods=["GET"])
def get_teachers():
    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT id, full_name, email
            FROM teachers
            ORDER BY full_name
        """)
        teachers = cursor.fetchall()

    return jsonify(teachers)


@teachers_bp.route("/", methods=["POST"])
def add_teacher():
    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name", "").strip()
    email = data.get("email")

    if not full_name:
        return jsonify({"error": "ФИО преподавателя обязательно"}), 400

    with get_db_cursor() as cursor:
        cursor.execute("""
            INSERT INTO teachers (full_name, email)
            VALUES (%s, %s)
            RETURNING id, full_name, email
        """, (full_name, email))

        teacher = cursor.fetchone()

    return jsonify(teacher), 201
