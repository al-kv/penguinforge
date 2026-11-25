#!/usr/bin/env python3
import os
from app import app, db
from models import LearningPath, PathModule

PREFIX_MAP = {
    # Тот же словарь, что и выше – можно вставить целиком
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
    # При необходимости можно добавить остальные префиксы, но для Troubleshooting они не критичны
}

DIAGNOSTIC_PREFIXES = ['network', 'logging', 'log', 'dns', 'disk', 'process', 'filter']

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
            'title': title,
            'level': level  # сохраняем уровень, чтобы потом группировать
        })
    return result

def seed_troubleshooting_master():
    with app.app_context():
        troubleshooting = LearningPath.query.filter_by(slug="troubleshooting-master").first()
        if troubleshooting:
            print("Путь troubleshooting-master существует. Обновляем модули...")
            PathModule.query.filter_by(path_id=troubleshooting.id).delete()
            db.session.commit()
        else:
            troubleshooting = LearningPath(
                slug="troubleshooting-master",
                title="Troubleshooting Master",
                description="Мастерская диагностика и устранение сложных инцидентов.",
                level="specialization_troubleshooting",
                estimated_weeks=10
            )
            db.session.add(troubleshooting)
            db.session.flush()

        base = os.path.join(os.path.dirname(__file__), 'scenarios')
        order = 1

        # 1. Собираем все chaos-сценарии по уровням
        chaos_by_level = {'junior': [], 'middle': [], 'senior': []}
        for level in ['junior', 'middle', 'senior']:
            chaos_path = os.path.join(base, 'chaos', level)
            if os.path.exists(chaos_path):
                chaos_by_level[level] = scan_scenarios(os.path.join(base, 'chaos'), level)

        # Создаём модули для каждого уровня chaos
        for level in ['junior', 'middle', 'senior']:
            scenarios = chaos_by_level[level]
            if not scenarios:
                continue
            content_items = [{'id': s['id'], 'title': s['title']} for s in scenarios]
            level_title = f"Chaos {level.capitalize()}"
            module = PathModule(
                path_id=troubleshooting.id,
                order=order,
                title=level_title,
                description=f"Инциденты уровня {level} – от простых до сложных.",
                estimated_hours=len(scenarios) * 0.5,
                content={"chaos_scenarios": content_items}
            )
            db.session.add(module)
            order += 1

        # 2. Опционально: добавляем диагностические лабораторные (некоторые избранные)
        diag_lab = []
        for level in ['junior', 'middle', 'senior']:
            lab_path = os.path.join(base, 'lab', level)
            if os.path.exists(lab_path):
                all_lab = scan_scenarios(os.path.join(base, 'lab'), level)
                # фильтруем по префиксам, связанным с диагностикой
                diag_lab.extend([s for s in all_lab if s['folder'].split('-')[0] in DIAGNOSTIC_PREFIXES])

        if diag_lab:
            content_items = [{'id': s['id'], 'title': s['title']} for s in diag_lab]
            module = PathModule(
                path_id=troubleshooting.id,
                order=order,
                title="Диагностические инструменты",
                description="Лабораторные работы, которые учат анализировать систему: сеть, логи, диски, процессы.",
                estimated_hours=len(diag_lab) * 1.5,
                content={"lab_scenarios": content_items}
            )
            db.session.add(module)

        db.session.commit()
        print(f"✅ Создан путь '{troubleshooting.title}' с {order} модулями.")

if __name__ == "__main__":
    seed_troubleshooting_master()
