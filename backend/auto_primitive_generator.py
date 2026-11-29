#!/usr/bin/env python3
import os, sys, requests, yaml, re, time, uuid
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import RawIncident

DATABASE_URL = os.environ['DATABASE_URL']
INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")
AI_TUTOR_URL = "http://ai-tutor:5002/generate-story"
PRIMITIVES_DIR = os.path.join(os.path.dirname(__file__), 'generated_primitives')
os.makedirs(PRIMITIVES_DIR, exist_ok=True)

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)


def _post_tutor(prompt, max_tokens=500, temperature=0.5, timeout=30):
    return requests.post(
        AI_TUTOR_URL,
        json={"prompt": prompt, "max_tokens": max_tokens, "temperature": temperature},
        headers={"X-Internal-Token": INTERNAL_TOKEN},
        timeout=timeout
    )


def generate_primitive(incident):
    prompt = (
        "Ты — эксперт по DevOps. Преврати следующий инцидент в YAML-примитив для генератора сценариев Linux Mastery. "
        "Формат полей: name (уникальное латиницей), description (на русском), level (beginner/intermediate/advanced), "
        "themes (список), type: rws, action_cmd (команда, которую должен выполнить студент), "
        "check_cmd (проверка выполнения). Ответ только YAML без комментариев. В песочнице нет интернета: не используй wget, curl, git clone, pip install, apt install, helm, ansible. Строй задание только на локальных командах Linux. action_cmd должен создавать проблему, check_cmd должен возвращать exit 1, пока она не исправлена.\n\n"
        f"Инцидент: {incident.title}\n{incident.body[:1000]}"
    )
    try:
        resp = _post_tutor(prompt, max_tokens=500, temperature=0.5)
        if resp.status_code == 200:
            yaml_text = resp.json().get("story", "")
            yaml_text = re.sub(r'```yaml|```', '', yaml_text).strip()
            return yaml_text
    except Exception as e:
        print(f"AI error: {e}")
    return None


def save_primitive(yaml_text):
    try:
        prim = yaml.safe_load(yaml_text)
        if not prim or 'name' not in prim:
            return False
        safe_name = re.sub(r'[^a-zA-Z0-9_-]', '', prim['name'])
        filename = f"auto_{int(time.time())}_{safe_name}.yaml"
        filepath = os.path.join(PRIMITIVES_DIR, filename)
        with open(filepath, 'w') as f:
            f.write(yaml_text)
        print(f"Saved primitive: {filename}")
        return True
    except Exception as e:
        print(f"Save error: {e}")
        return False


def check_usefulness(incident):
    prompt = f"Является ли этот инцидент учебно-полезным для DevOps-инженера? Ответь да/нет\n\n{incident.title} {incident.body[:300]}"
    try:
        resp = _post_tutor(prompt, max_tokens=5, temperature=0.2, timeout=10)
        if resp.status_code == 200:
            answer = resp.json().get('story', '').strip().lower()
            return answer.startswith('да')
    except Exception:
        pass
    return False


def main():
    session = Session()
    incidents = session.query(RawIncident).filter_by(status='new').limit(5).all()
    for inc in incidents:
        print(f"Processing: {inc.title}")
        if not check_usefulness(inc):
            inc.status = 'skipped'
            session.commit()
            continue
        yaml_text = generate_primitive(inc)
        if yaml_text and save_primitive(yaml_text):
            inc.status = 'processed'
        else:
            inc.status = 'failed'
        session.commit()
    session.close()


if __name__ == "__main__":
    main()
