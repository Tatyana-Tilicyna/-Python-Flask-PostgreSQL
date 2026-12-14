from flask import Blueprint, request, jsonify
from database import get_db_cursor
from datetime import datetime

classes_bp = Blueprint("classes", __name__)


def check_time_overlap(class_date, start_time, end_time, exclude_id=None):
    query = """
        SELECT id
        FROM classes
        WHERE class_date = %s
        AND start_time < %s
        AND end_time > %s
    """
    params = [class_date, end_time, start_time]

    if exclude_id is not None:
        query += " AND id != %s"
        params.append(exclude_id)

    with get_db_cursor() as cursor:
        cursor.execute(query, params)
        conflict = cursor.fetchone()

    return conflict is not None


def get_class_data(class_id):
    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT
                c.id,
                c.title,
                c.class_date::text AS class_date,
                c.start_time::text AS start_time,
                c.end_time::text AS end_time,
                c.description,
                c.classroom,
                c.status,
                c.subject_id,
                c.teacher_id,
                s.name AS subject_name,
                t.full_name AS teacher_name
            FROM classes c
            LEFT JOIN subjects s ON c.subject_id = s.id
            LEFT JOIN teachers t ON c.teacher_id = t.id
            WHERE c.id = %s
        """, (class_id,))
        return cursor.fetchone()


@classes_bp.route("/", methods=["GET"])
def get_classes():
    class_date = request.args.get("date")
    status = request.args.get("status")

    query = """
        SELECT
            c.id,
            c.title,
            c.class_date::text AS class_date,
            c.start_time::text AS start_time,
            c.end_time::text AS end_time,
            c.description,
            c.classroom,
            c.status,
            c.subject_id,
            c.teacher_id,
            s.name AS subject_name,
            t.full_name AS teacher_name
        FROM classes c
        LEFT JOIN subjects s ON c.subject_id = s.id
        LEFT JOIN teachers t ON c.teacher_id = t.id
        WHERE 1=1
    """
    params = []

    if class_date:
        query += " AND c.class_date = %s"
        params.append(class_date)

    if status:
        query += " AND c.status = %s"
        params.append(status)

    query += " ORDER BY c.class_date, c.start_time"

    with get_db_cursor() as cursor:
        cursor.execute(query, params)
        classes = cursor.fetchall()

    return jsonify(classes)


@classes_bp.route("/", methods=["POST"])
def add_class():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "").strip()
    class_date = data.get("class_date")
    start_time = data.get("start_time")
    end_time = data.get("end_time")
    description = data.get("description")
    classroom = data.get("classroom")
    subject_id = data.get("subject_id") or None
    teacher_id = data.get("teacher_id") or None

    if not title or not class_date or not start_time or not end_time:
        return jsonify({"error": "Заполните обязательные поля"}), 400

    try:
        datetime.strptime(class_date, "%Y-%m-%d")
        start = datetime.strptime(start_time, "%H:%M")
        end = datetime.strptime(end_time, "%H:%M")
    except ValueError:
        return jsonify({"error": "Неверный формат даты или времени"}), 400

    if start >= end:
        return jsonify({"error": "Время начала должно быть раньше времени окончания"}), 400

    if check_time_overlap(class_date, start_time, end_time):
        return jsonify({"error": "На это время уже запланировано другое занятие"}), 409

    with get_db_cursor() as cursor:
        cursor.execute("""
            INSERT INTO classes (
                title, class_date, start_time, end_time,
                description, classroom, subject_id, teacher_id
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, (
            title, class_date, start_time, end_time,
            description, classroom, subject_id, teacher_id
        ))
        new_id = cursor.fetchone()["id"]

    return jsonify(get_class_data(new_id)), 201


@classes_bp.route("/<int:class_id>", methods=["PUT"])
def edit_class(class_id):
    data = request.get_json(silent=True) or {}

    title = data.get("title", "").strip()
    class_date = data.get("class_date")
    start_time = data.get("start_time")
    end_time = data.get("end_time")

    if not title or not class_date or not start_time or not end_time:
        return jsonify({"error": "Заполните обязательные поля"}), 400

    try:
        datetime.strptime(class_date, "%Y-%m-%d")
        start = datetime.strptime(start_time, "%H:%M")
        end = datetime.strptime(end_time, "%H:%M")
    except ValueError:
        return jsonify({"error": "Неверный формат даты или времени"}), 400

    if start >= end:
        return jsonify({"error": "Время начала должно быть раньше времени окончания"}), 400

    if check_time_overlap(class_date, start_time, end_time, class_id):
        return jsonify({"error": "На это время уже запланировано другое занятие"}), 409

    with get_db_cursor() as cursor:
        cursor.execute("""
            UPDATE classes
            SET title = %s,
                class_date = %s,
                start_time = %s,
                end_time = %s,
                description = %s,
                classroom = %s,
                subject_id = %s,
                teacher_id = %s
            WHERE id = %s
            RETURNING id
        """, (
            title, class_date, start_time, end_time,
            data.get("description"),
            data.get("classroom"),
            data.get("subject_id") or None,
            data.get("teacher_id") or None,
            class_id
        ))
        result = cursor.fetchone()

    if not result:
        return jsonify({"error": "Занятие не найдено"}), 404

    return jsonify(get_class_data(class_id))


@classes_bp.route("/<int:class_id>", methods=["DELETE"])
def remove_class(class_id):
    with get_db_cursor() as cursor:
        cursor.execute("""
            DELETE FROM classes
            WHERE id = %s
            RETURNING id
        """, (class_id,))
        result = cursor.fetchone()

    if not result:
        return jsonify({"error": "Занятие не найдено"}), 404

    return jsonify({"message": "Занятие удалено"})


@classes_bp.route("/<int:class_id>/status", methods=["PATCH"])
def change_status(class_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")

    if status not in ["Предстоит", "Выполнено"]:
        return jsonify({"error": "Недопустимый статус"}), 400

    with get_db_cursor() as cursor:
        cursor.execute("""
            UPDATE classes
            SET status = %s
            WHERE id = %s
            RETURNING id
        """, (status, class_id))
        result = cursor.fetchone()

    if not result:
        return jsonify({"error": "Занятие не найдено"}), 404

    return jsonify(get_class_data(class_id))


@classes_bp.route("/statistics", methods=["GET"])
def get_statistics():
    class_date = request.args.get("date")

    if not class_date:
        return jsonify({"error": "Укажите дату"}), 400

    try:
        datetime.strptime(class_date, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "Неверный формат даты"}), 400

    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT
                COUNT(*) AS total_classes,
                COUNT(*) FILTER (WHERE status = 'Выполнено') AS completed_classes,
                COUNT(*) FILTER (WHERE status = 'Предстоит') AS upcoming_classes,
                COALESCE(
                    SUM(EXTRACT(EPOCH FROM (end_time - start_time)) / 60),
                    0
                ) AS total_minutes
            FROM classes
            WHERE class_date = %s
        """, (class_date,))
        result = cursor.fetchone()

    return jsonify({
        "total_classes": result["total_classes"],
        "completed_classes": result["completed_classes"],
        "upcoming_classes": result["upcoming_classes"],
        "total_minutes": int(result["total_minutes"])
    })
