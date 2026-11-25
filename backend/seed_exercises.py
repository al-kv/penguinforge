#!/usr/bin/env python3
import json
import uuid
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import app, db
from models import LinuxCommand, Exercise

def seed_exercises():
    json_path = os.path.join(os.path.dirname(__file__), 'exercises_data.json')
    if not os.path.exists(json_path):
        print(f"Ошибка: файл {json_path} не найден.")
        return

    with open(json_path, 'r', encoding='utf-8') as f:
        exercises = json.load(f)

    with app.app_context():
        count_added = 0
        count_updated = 0
        count_skipped = 0

        for item in exercises:
            command_name = item.get('command_name')
            if not command_name:
                print("Пропуск записи без command_name")
                count_skipped += 1
                continue

            command = LinuxCommand.query.filter_by(name=command_name).first()
            if not command:
                print(f"Команда '{command_name}' не найдена в БД. Упражнение пропущено.")
                count_skipped += 1
                continue

            existing = Exercise.query.filter_by(command_id=command.id).first()
            if existing:
                # Обновляем все поля, которые присутствуют в JSON
                for field in ['task', 'expected_output', 'hint', 'difficulty', 'explanation',
                              'exercise_type', 'options', 'alternative_answers', 'hints',
                              'chain', 'doc_link']:
                    if field in item:
                        setattr(existing, field, item[field])
                count_updated += 1
            else:
                # Создаём новое упражнение
                exercise_data = {
                    'id': str(uuid.uuid4()),
                    'command_id': command.id,
                }
                for field in ['task', 'expected_output', 'hint', 'difficulty', 'explanation',
                              'exercise_type', 'options', 'alternative_answers', 'hints',
                              'chain', 'doc_link']:
                    if field in item:
                        exercise_data[field] = item[field]
                exercise = Exercise(**exercise_data)
                db.session.add(exercise)
                count_added += 1

        try:
            db.session.commit()
            print(f"Загрузка завершена. Добавлено: {count_added}, обновлено: {count_updated}, пропущено: {count_skipped}.")
        except Exception as e:
            db.session.rollback()
            print(f"Ошибка при коммите: {e}. Транзакция откачена.")

if __name__ == '__main__':
    seed_exercises()
