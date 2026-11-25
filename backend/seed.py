#!/usr/bin/env python3
from app import app, db
from models import LinuxCommand, Flashcard
from routes.seed_commands import COMMANDS
import uuid

def seed():
    with app.app_context():
        print(f"🚀 Запуск идемпотентного сида: {len(COMMANDS)} команд")

        added_commands = 0
        updated_commands = 0
        added_cards = 0
        updated_cards = 0

        try:
            for cmd_data in COMMANDS:
                name = cmd_data.get('name', '').strip()
                if not name:
                    continue

                # === 1. Команда (upsert) ===
                command = LinuxCommand.query.filter_by(name=name).first()
                if command:
                    command.description = cmd_data.get('description', command.description)
                    command.syntax = cmd_data.get('syntax', command.syntax)
                    command.examples = cmd_data.get('examples', command.examples)
                    command.category = cmd_data.get('category', command.category)
                    command.difficulty = cmd_data.get('difficulty', command.difficulty)
                    updated_commands += 1
                else:
                    command = LinuxCommand(
                        id=str(uuid.uuid4()),
                        name=name,
                        description=cmd_data.get('description', ''),
                        syntax=cmd_data.get('syntax', ''),
                        examples=cmd_data.get('examples', []),
                        category=cmd_data.get('category', 'general'),
                        difficulty=cmd_data.get('difficulty', 'beginner')
                    )
                    db.session.add(command)
                    added_commands += 1

                db.session.flush()   # ← обязательно, чтобы id был доступен сразу

                # === 2. Карточка (одна на команду) ===
                question = f"Что делает команда '{name}'?"
                answer = cmd_data.get('description', '')

                flashcard = Flashcard.query.filter_by(command_id=command.id).first()
                if flashcard:
                    flashcard.question = question
                    flashcard.answer = answer
                    updated_cards += 1
                else:
                    flashcard = Flashcard(
                        id=str(uuid.uuid4()),
                        command_id=command.id,
                        question=question,
                        answer=answer
                    )
                    db.session.add(flashcard)
                    added_cards += 1

            db.session.commit()
            print(f"✅ Команды: добавлено {added_commands}, обновлено {updated_commands}")
            print(f"✅ Карточки: добавлено {added_cards}, обновлено {updated_cards}")

        except Exception as e:
            db.session.rollback()
            print(f"❌ Ошибка при сиде: {e}")
            raise

if __name__ == '__main__':
    seed()
