#!/usr/bin/env python3
import os
from app import app, db
from models import LearningPath, PathModule

PREFIX_MAP = {
    'astra': 'Astra Linux',
    'redos': 'РЕД ОС',
    'alt': 'Альт Linux',
    'mac': 'Mandatory Access Control',
    'crypto': 'Криптография (ГОСТ)',
    'firewall': 'Межсетевые экраны',
    'network': 'Сетевые настройки',
    'nginx': 'Веб-сервер (nginx)',
    'postgresql': 'Базы данных (PostgreSQL)',
    'docker': 'Контейнеризация',
    'monitoring': 'Мониторинг',
}

def read_file(path):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return f.read().strip()
    except FileNotFoundError:
        return None

def scan_scenarios(base_dir, level):
    root = os.path.join(base_dir, level)
    if not os.path.exists(root):
        return []
    result = []
    for d in os.listdir(root):
        full = os.path.join(root, d)
        if not os.path.isdir(full):
            continue
        if not os.path.exists(os.path.join(full, 'check.sh')):
            continue
        scenario_id = read_file(os.path.join(full, 'id'))
        if not scenario_id:
            scenario_id = d
        title = read_file(os.path.join(full, 'title'))
        if not title:
            title = d
        result.append({
            'folder': d,
            'id': scenario_id,
            'title': title
        })
    return result

def group_by_prefix(scenarios):
    groups = {}
    for s in scenarios:
        prefix = s['folder'].split('-')[0]
        groups.setdefault(prefix, []).append(s)
    return groups

def seed_import_path():
    with app.app_context():
        # Проверяем, существует ли уже путь
        path = LearningPath.query.filter_by(slug="import-substitution-specialist").first()
        
        if not path:
            # Создаём новый путь, если его нет
            path = LearningPath(
                slug="import-substitution-specialist",
                title="Специалист по Импортозамещению (Astra Linux + РЕД ОС)",
                description="Полный путь для работы с российскими ОС: установка, настройка, безопасность, сервисы, диагностика.",
                level="specialization_import",
                estimated_weeks=10
            )
            db.session.add(path)
            db.session.flush()
            print(f"✅ Создан новый путь '{path.title}'")
        else:
            print(f"ℹ️  Путь '{path.title}' уже существует. Добавляем новые модули...")

        base = os.path.join(os.path.dirname(__file__), 'scenarios', 'import-substitution')
        
        # Начинаем со следующего номера после существующих модулей
        order = PathModule.query.filter_by(path_id=path.id).count() + 1

        # Лабораторные работы
        for level in ['junior', 'middle', 'senior', 'lead']:
            lab_scenarios = scan_scenarios(os.path.join(base, 'lab'), level)
            lab_groups = group_by_prefix(lab_scenarios)
            for prefix, group in sorted(lab_groups.items()):
                title = PREFIX_MAP.get(prefix, f"Тема: {prefix}")
                content_items = [{'id': s['id'], 'title': s['title']} for s in group]
                module = PathModule(
                    path_id=path.id,
                    order=order,
                    title=f"[{level.capitalize()}] {title}",
                    description=f"Лабораторные работы уровня {level} по теме «{title}»",
                    estimated_hours=len(group) * 1.5,
                    content={"lab_scenarios": content_items}
                )
                db.session.add(module)
                order += 1

        # Chaos-сценарии
        for level in ['junior', 'middle', 'senior', 'lead']:
            chaos_scenarios = scan_scenarios(os.path.join(base, 'chaos'), level)
            if chaos_scenarios:
                content_items = [{'id': s['id'], 'title': s['title']} for s in chaos_scenarios]
                module = PathModule(
                    path_id=path.id,
                    order=order,
                    title=f"[{level.capitalize()}] Chaos – инциденты в российских ОС",
                    description=f"Диагностика и устранение неполадок уровня {level} в Astra Linux / РЕД ОС.",
                    estimated_hours=len(chaos_scenarios) * 0.5,
                    content={"chaos_scenarios": content_items}
                )
                db.session.add(module)
                order += 1

        db.session.commit()
        print(f"✅ Готово. Путь '{path.title}' теперь содержит {order-1} модулей.")

if __name__ == "__main__":
    seed_import_path()
