#!/usr/bin/env python3
import os
from app import app, db
from models import LearningPath, PathModule
PREFIX_MAP = {
    # Существующие префиксы
    'incident': 'Реагирование на инциденты',
    'forensics': 'Форензика',
    'malware': 'Анализ вредоносного ПО',
    'network': 'Сетевые атаки',
    'web': 'Веб-безопасность',
    'audit': 'Аудит и мониторинг',
    'hardening': 'Харденинг систем',
    'phishing': 'Фишинг и соц. инженерия',
    'log': 'Анализ логов',
    
    # Новые префиксы для покрытия всех созданных папок
    'auth': 'Аутентификация',
    'cron': 'Планировщики (cron/at)',
    'hidden': 'Скрытые файлы и процессы',
    'history': 'Анализ истории',
    'integrity': 'Целостность системы',
    'open': 'Сетевые порты',
    'rootkit': 'Руткиты',
    'suid': 'SUID-файлы',
    'timeline': 'Временные метки',
    'ufw': 'Файрвол (UFW)',
    'weblog': 'Логи веб-сервера',
    
    'auditd': 'Расширенный аудит (auditd)',
    'fail2ban': 'Защита SSH (fail2ban)',
    'inotify': 'Мониторинг ФС (inotify)',
    'ioc': 'Индикаторы компрометации',
    'journald': 'Логи systemd-journald',
    'memory': 'Анализ памяти',
    'metadata': 'Метаданные файлов',
    'pii': 'Чувствительные данные',
    'postfix': 'Почтовый сервер (Postfix)',
    'process': 'Анализ процессов',
    'static': 'Статический анализ',
    'tcpdump': 'Анализ трафика (tcpdump)',
    'tls': 'Шифрование TLS',
    'zeek': 'Анализ трафика (Zeek)',
    
    'browser': 'Форензика браузера',
    'cuckoo': 'Песочница Cuckoo',
    'ir': 'Incident Response',
    'kernel': 'Ядро системы',
    'misp': 'Threat Intelligence (MISP)',
    'ossec': 'HIDS (OSSEC)',
    'raid': 'RAID-массивы',
    'raw': 'Сырые дампы',
    'shellcode': 'Анализ шелл-кода',
    'snort': 'IDS/IPS (Snort)',
    'suricata': 'IDS/IPS (Suricata)',
    
    'bashrc': 'Бэкдоры (.bashrc)',
    'crypto': 'Криптомайнеры',
    'malicious': 'Вредоносные задания',
    'passwd': 'Учётные записи (/etc/passwd)',
    'spam': 'Спам-рассылки',
    'ssh': 'SSH-атаки',
    'suspicious': 'Подозрительная активность',
    'trojan': 'Троянские программы',
    
    'botnet': 'Ботнеты',
    'dirtycow': 'Эксплуатация ядра (Dirty COW)',
    'ldpreload': 'Подмена библиотек (LD_PRELOAD)',
    'lfi': 'Local File Inclusion',
    'ransomware': 'Шифровальщики',
    'snmp': 'Утечка через SNMP',
    'sqli': 'SQL-инъекции',
    'sudo': 'Эксплуатация sudo',
    'systemd': 'Закрепление через systemd',
    'webshell': 'Веб-шеллы',
    'wordpress': 'Уязвимости WordPress',
    
    'dns': 'DNS-туннели',
    'docker': 'Безопасность контейнеров',
    'full': 'Комплексные атаки',
    'icmp': 'ICMP-туннели',
    'log4shell': 'Log4Shell (CVE-2021-44228)',
    'multistage': 'Многослойные атаки',
    'stego': 'Стеганография',
    'supplychain': 'Атаки на цепочку поставок',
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

def seed_blue_team():
    with app.app_context():
        blue = LearningPath.query.filter_by(slug="cyber-defense-analyst").first()
        if blue:
            print("Путь cyber-defense-analyst существует. Обновляем модули...")
            PathModule.query.filter_by(path_id=blue.id).delete()
            db.session.commit()
        else:
            blue = LearningPath(
                slug="cyber-defense-analyst",
            title="Cyber Defense Analyst (Blue Team)",
            description="Специализация по кибербезопасности: расследование инцидентов, анализ ВПО, форензика, защита сети и веб-приложений.",
            level="specialization_blue_team",
            estimated_weeks=10
            )
            db.session.add(blue)
            db.session.flush()

        base = os.path.join(os.path.dirname(__file__), 'scenarios', 'blue-team')
        order = 1

        # Проходим по уровням и типам (lab, chaos)
        for level in ['junior', 'middle', 'senior']:
            for stype in ['lab', 'chaos']:
                scenarios = scan_scenarios(os.path.join(base, stype), level)
                if not scenarios:
                    continue
                groups = group_by_prefix(scenarios)
                for prefix, group in sorted(groups.items()):
                    title = PREFIX_MAP.get(prefix, f"Тема: {prefix}")
                    content_items = [{'id': s['id'], 'title': s['title']} for s in group]
                    module = PathModule(
                        path_id=blue.id,
                        order=order,
                        title=f"[{level.capitalize()}] {title} ({stype.capitalize()})",
                        description=f"{'Лабораторные работы' if stype=='lab' else 'Инциденты'} уровня {level} по теме «{title}»",
                        estimated_hours=len(group) * 1.5,
                        content={f"{stype}_scenarios": content_items}
                    )
                    db.session.add(module)
                    order += 1

        db.session.commit()
        print(f"✅ Создан путь '{blue.title}' с {order-1} модулями.")

if __name__ == "__main__":
    seed_blue_team()
