#!/usr/bin/env python3
import os, sys, json, random, time, logging
import requests
import psycopg2
from psycopg2.extras import Json

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s: %(message)s')
logger = logging.getLogger(__name__)

GENERATOR_URL = "http://generator:5001"
AI_TUTOR_URL = "http://ai-tutor:5002"
INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")


def _internal_headers():
    return {"X-Internal-Token": INTERNAL_TOKEN}

DATABASE_URL = os.environ["DATABASE_URL"]
QUESTS_PER_DAY = 7
LEVELS = ["junior", "middle", "senior"]


def get_primitives():
    resp = requests.get(f"{GENERATOR_URL}/primitives", headers=_internal_headers(), timeout=10)
    resp.raise_for_status()
    return resp.json()


def generate_scenario(primitive_names, scenario_type="chaos"):
    payload = {
        "primitives": primitive_names,
        "type": scenario_type,
        "validate": True
    }
    resp = requests.post(f"{GENERATOR_URL}/generate", json=payload, headers=_internal_headers(), timeout=300)
    if resp.status_code != 200:
        raise RuntimeError(f"Generator failed: {resp.text}")
    return resp.json()


def generate_story(description, difficulty):
    prompt = (
        f"Ты — креативный сценарист образовательной платформы по DevOps. "
        f"На основе технического описания инцидента придумай короткую детективную завязку "
        f"(2-3 предложения) от лица компании, где произошла авария. Упомяни вымышленное название компании, "
        f"время суток, критичность ситуации. Не пиши решение, только описание проблемы.\n\n"
        f"Техническое описание: {description}\n\n"
        f"Уровень сложности: {difficulty}\n\n"
        f"История:"
    )
    try:
        resp = requests.post(
            f"{AI_TUTOR_URL}/generate-story",
            json={"prompt": prompt, "max_tokens": 150},
            headers=_internal_headers(),
            timeout=30
        )
        if resp.status_code == 200:
            return resp.json().get("story", description[:200])
    except Exception as e:
        logger.warning(f"AI story generation failed, using fallback: {e}")
    return f"Загадочный инцидент: {description[:200]}..."


def main():
    random.seed()
    conn = psycopg2.connect(DATABASE_URL)
    primitives = get_primitives()
    by_level = {l: [] for l in LEVELS}
    for p in primitives:
        lvl = p.get("level", "junior")
        if lvl in by_level:
            by_level[lvl].append(p)

    for i in range(QUESTS_PER_DAY):
        level = random.choices(LEVELS, weights=[0.3, 0.4, 0.3])[0]
        candidates = by_level[level] or primitives
        num = random.randint(1, 2)
        selected = random.sample(candidates, min(num, len(candidates)))
        prim_ids = [p["id"] for p in selected]

        sandbox_type = None
        for p in selected:
            st = p.get('sandbox_type')
            if st:
                sandbox_type = st
                break

        stype = "chaos" if random.random() < 0.7 else "lab"
        try:
            gen_result = generate_scenario(prim_ids, stype)

            # ВАЖНО: generator/server.py удаляет tmpdir сразу после ответа,
            # поэтому scripts приходят в JSON, а не по path.
            scripts = gen_result.get("scripts") or {}
            if not isinstance(scripts, dict):
                scripts = {}

            # Страховка: если по какой-то причине scripts пустые — пропускаем квест.
            # Иначе в БД попадёт битый квест без check.sh, и юзер получит 500.
            if not scripts.get("check.sh"):
                logger.warning(
                    "quest %d: generator вернул scripts без check.sh (keys=%s), пропускаем",
                    i, list(scripts.keys()),
                )
                continue

            description = scripts.get("description.md") or gen_result.get("description", "")
            story = generate_story(description, level)

            quest = {
                "id": f"quest_{int(time.time())}_{i}",
                "title": f"Расследование: {selected[0].get('name', prim_ids[0])}",
                "story": story,
                "scenario_data": {
                    "scripts": scripts,
                    "type": stype,
                    "requires_systemd": any(p.get("requires_systemd", False) for p in selected),
                    "sandbox_type": sandbox_type,
                    "hint": description[:200]
                },
                "difficulty": level,
                "themes": list(set(t for p in selected for t in p.get("themes", [])))
            }

            cur = conn.cursor()
            cur.execute(
                """INSERT INTO incident_quests (id, title, story, scenario_data, difficulty, themes)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (quest["id"], quest["title"], quest["story"],
                 Json(quest["scenario_data"]), quest["difficulty"], Json(quest.get("themes", [])))
            )
            conn.commit()
            logger.info(f"Created quest: {quest['title']}")
        except Exception as e:
            logger.error(f"Quest {i} failed: {e}")
            continue

    conn.close()


if __name__ == "__main__":
    main()
