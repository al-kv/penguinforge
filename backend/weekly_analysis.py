#!/usr/bin/env python3
import os, sys, requests
from app import app, db
from models import User, ExerciseResult, WeeklyPlan
from datetime import date, timedelta
from sqlalchemy import func

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")


def get_error_summary(user_id, start_date, end_date):
    errors = ExerciseResult.query.filter(
        ExerciseResult.user_id == user_id,
        ExerciseResult.is_correct == False,
        ExerciseResult.created_at >= start_date,
        ExerciseResult.created_at < end_date
    ).all()
    if not errors:
        return None
    commands = set()
    for err in errors:
        from models import Exercise, LinuxCommand
        exercise = db.session.get(Exercise, err.exercise_id)
        if exercise:
            cmd = db.session.get(LinuxCommand, exercise.command_id)
            if cmd:
                commands.add(cmd.name)
    return {"errors": list(commands)[:10]}


def main():
    with app.app_context():

        end_date = date.today()
        start_date = end_date - timedelta(days=7)
        users = User.query.all()
        for user in users:
            summary = get_error_summary(user.id, start_date, end_date)
            if not summary:
                continue
            prompt = f"Составь план повторения на следующую неделю. Ошибки: {summary['errors']}. Уровень: {user.current_level}."
            try:
                resp = requests.post(
                    "http://ai-tutor:5002/generate-story",
                    json={"prompt": prompt, "max_tokens": 300},
                    headers={"X-Internal-Token": INTERNAL_TOKEN},
                    timeout=10
                )
                plan_text = resp.json().get("story", "")
            except Exception:
                plan_text = "Повторите команды: " + ", ".join(summary['errors'])
            plan = WeeklyPlan(
                user_id=user.id,
                week_start=start_date,
                plan_data={"text": plan_text, "themes": summary['errors']}
            )
            db.session.add(plan)
            db.session.commit()


if __name__ == '__main__':
    main()
