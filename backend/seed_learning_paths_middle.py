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

def seed_middle_path():
    with app.app_context():
        middle = LearningPath.query.filter_by(slug="linux-middle-admin").first()
        if middle:
            print("Путь linux-middle-admin существует. Обновляем модули...")
            PathModule.query.filter_by(path_id=middle.id).delete()
            db.session.commit()
        else:
            middle = LearningPath(
                slug="linux-middle-admin",
                title="Linux Middle Administrator",
                description="Путь развития до Middle. Включает продвинутые сценарии.",
                level="middle",
                estimated_weeks=8
            )
            db.session.add(middle)
            db.session.flush()

        base = os.path.join(os.path.dirname(__file__), 'scenarios')
        lab_middle = scan_scenarios(os.path.join(base, 'lab'), 'middle')
        chaos_middle = scan_scenarios(os.path.join(base, 'chaos'), 'middle')

        lab_groups = group_by_prefix(lab_middle)
        order = 1
        for prefix, group in sorted(lab_groups.items()):
            title = PREFIX_MAP.get(prefix, f"Тема: {prefix}")
            content_items = [{'id': s['id'], 'title': s['title']} for s in group]
            module = PathModule(
                path_id=middle.id,
                order=order,
                title=title,
                description=f"Лабораторные работы по теме «{title}»",
                estimated_hours=len(group) * 1.5,
                content={"lab_scenarios": content_items}
            )
            db.session.add(module)
            order += 1

        if chaos_middle:
            content_items = [{'id': s['id'], 'title': s['title']} for s in chaos_middle]
            module = PathModule(
                path_id=middle.id,
                order=order,
                title="Инциденты и неполадки (Chaos Middle)",
                description="Диагностика и исправление проблем уровня Middle.",
                estimated_hours=len(chaos_middle) * 0.5,
                content={"chaos_scenarios": content_items}
            )
            db.session.add(module)

        db.session.commit()
        print(f"✅ Создан путь '{middle.title}' с {order} модулями (включая chaos).")

if __name__ == "__main__":
    seed_middle_path()
