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
    'istio': 'Istio Service Mesh',
    'vault': 'HashiCorp Vault',
    'packer': 'Packer',
    'opa': 'Open Policy Agent',
    'kyverno': 'Kyverno',
    'crossplane': 'Crossplane',
    'pulumi': 'Pulumi',
    'terragrunt': 'Terragrunt',
    'trivy': 'Trivy',
    'falco': 'Falco',
    'sealed': 'Sealed Secrets',
    'loki': 'Loki',
    'tempo': 'Tempo',
    'opentelemetry': 'OpenTelemetry',
    'blackbox': 'Blackbox Exporter',
    'rabbitmq': 'RabbitMQ',
    'redis': 'Redis',
}

# Префиксы, которые относятся к DevOps-инструментам
DEVOPS_PREFIXES = [
    'docker', 'ansible', 'k8s', 'kubernetes', 'terraform', 'cicd', 'gitlab',
    'github', 'jenkins', 'prometheus', 'grafana', 'helm', 'aws', 'azure', 'gcp',
    'istio', 'vault', 'packer', 'opa', 'kyverno', 'crossplane', 'pulumi',
    'terragrunt', 'trivy', 'falco', 'sealed', 'loki', 'tempo', 'opentelemetry',
    'blackbox', 'rabbitmq', 'redis',
]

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

def filter_by_prefixes(scenarios, prefixes):
    return [s for s in scenarios if s['folder'].split('-')[0] in prefixes]

def seed_devops_practitioner():
    with app.app_context():
        devops = LearningPath.query.filter_by(slug="devops-practitioner").first()
        if devops:
            print("Путь devops-practitioner существует. Обновляем модули...")
            PathModule.query.filter_by(path_id=devops.id).delete()
            db.session.commit()
        else:
            devops = LearningPath(
                slug="devops-practitioner",
                title="DevOps Practitioner",
                description="Специализация по автоматизации, CI/CD, Kubernetes, облакам и Infrastructure as Code.",
                level="specialization_devops",
                estimated_weeks=10
            )
            db.session.add(devops)
            db.session.flush()

        base = os.path.join(os.path.dirname(__file__), 'scenarios')

        # Собираем лабораторные работы по DevOps-префиксам из всех уровней
        all_lab = []
        all_chaos = []
        for level in ['junior', 'middle', 'senior']:
            lab_path = os.path.join(base, 'lab', level)
            chaos_path = os.path.join(base, 'chaos', level)
            if os.path.exists(lab_path):
                all_lab.extend(scan_scenarios(os.path.join(base, 'lab'), level))
            if os.path.exists(chaos_path):
                all_chaos.extend(scan_scenarios(os.path.join(base, 'chaos'), level))

        devops_lab = filter_by_prefixes(all_lab, DEVOPS_PREFIXES)
        devops_chaos = filter_by_prefixes(all_chaos, DEVOPS_PREFIXES)

        # Группируем лабораторные по префиксам
        lab_groups = group_by_prefix(devops_lab)
        order = 1
        for prefix, group in sorted(lab_groups.items()):
            title = PREFIX_MAP.get(prefix, f"Тема: {prefix}")
            content_items = [{'id': s['id'], 'title': s['title']} for s in group]
            module = PathModule(
                path_id=devops.id,
                order=order,
                title=title,
                description=f"Лабораторные работы по теме «{title}»",
                estimated_hours=len(group) * 1.5,
                content={"lab_scenarios": content_items}
            )
            db.session.add(module)
            order += 1

        # DevOps-хаос отдельным модулем
        if devops_chaos:
            content_items = [{'id': s['id'], 'title': s['title']} for s in devops_chaos]
            module = PathModule(
                path_id=devops.id,
                order=order,
                title="DevOps-инциденты (Chaos)",
                description="Диагностика и исправление проблем DevOps-инфраструктуры.",
                estimated_hours=len(devops_chaos) * 0.5,
                content={"chaos_scenarios": content_items}
            )
            db.session.add(module)

        db.session.commit()
        print(f"✅ Создан путь '{devops.title}' с {order} модулями (включая chaos).")

if __name__ == "__main__":
    seed_devops_practitioner()
