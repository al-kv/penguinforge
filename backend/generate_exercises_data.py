#!/usr/bin/env python3
import json
import os
import random
from app import app
from routes.seed_commands import COMMANDS

random.seed(42)  # для воспроизводимости

# Словари для быстрого доступа
commands_by_name = {cmd['name']: cmd for cmd in COMMANDS}
commands_by_category = {}
for cmd in COMMANDS:
    cat = cmd.get('category', 'general')
    commands_by_category.setdefault(cat, []).append(cmd['name'])

def generate_options(correct_name, category):
    """Генерирует 4 варианта: правильный + 3 других из той же категории"""
    other = [n for n in commands_by_category.get(category, []) if n != correct_name]
    # Если в категории меньше 3 других, добираем случайными из всего списка
    while len(other) < 3:
        candidate = random.choice(list(commands_by_name.keys()))
        if candidate != correct_name and candidate not in other:
            other.append(candidate)
    selected = other[:3]
    options = [correct_name] + selected
    random.shuffle(options)
    return [{'text': opt, 'correct': opt == correct_name} for opt in options]

def generate():
    json_path = 'exercises_data.json'
    # Загружаем старые данные, чтобы сохранить ручные правки (если есть)
    old = {}
    if os.path.exists(json_path):
        with open(json_path, 'r', encoding='utf-8') as f:
            for item in json.load(f):
                old[item['command_name']] = item

    new_data = []
    for cmd in COMMANDS:
        name = cmd['name']
        old_item = old.get(name, {})
        category = cmd.get('category', 'general')
        description = cmd.get('description', f'команда {name}')

        ex = {
    "command_name": name,
    "exercise_type": "multiple_choice",
    "task": f"Какая команда {description[0].lower() + description[1:].rstrip('.')}?",
    "options": generate_options(name, category),
    "explanation": description,
    "hints": [
        f"Посмотри описание команды {name}",
        "Вспомни типичные опции из этой категории",
        f"Правильный ответ: {name}"
    ],
    "difficulty": old_item.get('difficulty', cmd.get('difficulty', 'beginner')),
    "man_command": name,      # ← НОВОЕ ПОЛЕ
    "doc_link": None          # старое убираем
}
        new_data.append(ex)

    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(new_data, f, ensure_ascii=False, indent=2)

    print(f"✅ Создано {len(new_data)} multiple_choice упражнений для ВСЕХ команд!")

if __name__ == '__main__':
    with app.app_context():
        generate()
