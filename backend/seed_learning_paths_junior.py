#!/usr/bin/env python3
import os
from app import app, db
from models import LearningPath, PathModule

PREFIX_MAP = {
    'navigation': 'Основы навигации',
    'files': 'Работа с файлами',
    'view': 'Просмотр файлов',
    'permissions': 'Права и владельцы',
    'users': 'Пользователи и группы',
    'process': 'Процессы',
    'package': 'Пакеты и репозитории',
    'archive': 'Архивация',
    'filter': 'Фильтрация текста',
    'network': 'Сеть и протоколы',
    'disks': 'Диски и монтирование',
    'bash': 'Скрипты Bash',
    'logging': 'Логирование',
    'scheduler': 'Планировщики (cron/at)',
    'script': 'Скрипты (отладка)',
    'cron': 'Планировщики (cron)',
    'hostname': 'Сеть (hostname)',
    'hosts': 'Сеть (hosts)',
    'dns': 'DNS',
    'dhcp': 'DHCP',
    'interface': 'Сетевые интерфейсы',
    'resolv': 'DNS (resolv)',
    'sshd': 'SSH',
    'mysql': 'MySQL',
    'nginx': 'Nginx',
    'apt': 'APT пакеты',
    'dpkg': 'DPKG пакеты',
    'sudoers': 'Sudo',
    'chmod': 'Права (chmod)',
    'group': 'Группы',
    'user': 'Пользователи',
    'disk': 'Диски',
    'log': 'Логи',
    'tmp': 'Временные файлы',
    'wrong': 'Сеть (шлюз/repo)',
    'missing': 'Ключи/доступ',
    'firewall': 'Firewall',
    'docker': 'Docker',
    'ansible': 'Ansible',
    'auth': 'Аутентификация',
    'logs': 'Логи',
    'k8s': 'Kubernetes',
    'terraform': 'Terraform',
    'cicd': 'CI/CD',
    'prometheus': 'Prometheus',
    'grafana': 'Grafana',
    'helm': 'Helm',
    'aws': 'AWS',
    'azure': 'Azure',
    'gcp': 'GCP',
}


def read_file(path):
    """Читает содержимое файла и возвращает строку без пробелов по краям."""
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return f.read().strip()
    except FileNotFoundError:
        return None


def scan_scenarios(base_dir, level):
    """
    Возвращает список словарей для всех сценариев уровня level.
    Каждый словарь: {
        'folder': имя папки,
        'id': уникальный id сценария (из файла id или имя папки),
        'title': человеческое название (из файла title или имя папки)
    }
    """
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
            # fallback – имя папки (так ищет sandbox)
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
    """Группирует сценарии по префиксу имени папки (до первого '-')."""
    groups = {}
    for s in scenarios:
        prefix = s['folder'].split('-')[0]
        groups.setdefault(prefix, []).append(s)
    return groups


def seed_learning_paths():
    with app.app_context():
        junior = LearningPath.query.filter_by(slug="linux-junior-admin").first()
        if junior:
            print("Путь linux-junior-admin существует. Обновляем модули...")
            PathModule.query.filter_by(path_id=junior.id).delete()
            db.session.commit()
        else:
            junior = LearningPath(
                slug="linux-junior-admin",
                title="Linux Junior Administrator",
                description="Полный путь от новичка до уверенного Junior Linux-администратора. Все сценарии уровня Junior.",
                level="junior",
                estimated_weeks=6
            )
            db.session.add(junior)
            db.session.flush()

        base = os.path.join(os.path.dirname(__file__), 'scenarios')

        lab_junior = scan_scenarios(os.path.join(base, 'lab'), 'junior')
        chaos_junior = scan_scenarios(os.path.join(base, 'chaos'), 'junior')

        # Группируем лабораторные работы по префиксам
        lab_groups = group_by_prefix(lab_junior)
        order = 1
        for prefix, group in sorted(lab_groups.items()):
            title = PREFIX_MAP.get(prefix, f"Тема: {prefix}")
            # Формируем массив объектов {id, title}
            content_items = [{'id': s['id'], 'title': s['title']} for s in group]

            module = PathModule(
                path_id=junior.id,
                order=order,
                title=title,
                description=f"Лабораторные работы по теме «{title}»",
                estimated_hours=len(group) * 1.5,
                content={"lab_scenarios": content_items}
            )
            db.session.add(module)
            order += 1

        # Chaos-сценарии отдельным модулем
        if chaos_junior:
            content_items = [{'id': s['id'], 'title': s['title']} for s in chaos_junior]
            module = PathModule(
                path_id=junior.id,
                order=order,
                title="Инциденты и неполадки (Chaos Junior)",
                description="Диагностика и исправление типовых проблем уровня Junior.",
                estimated_hours=len(chaos_junior) * 0.5,
                content={"chaos_scenarios": content_items}
            )
            db.session.add(module)

        db.session.commit()
        print(f"✅ Создан путь '{junior.title}' с {order} модулями (включая chaos).")


if __name__ == "__main__":
    seed_learning_paths()
