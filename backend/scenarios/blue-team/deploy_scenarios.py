#!/usr/bin/env python3
import os
import re

# Карта: имя_папки_из_файла -> относительный_путь_в_blue-team
folder_to_path = {
    # LAB JUNIOR
    'lab-weblog-analysis': 'lab/junior/weblog-analysis',
    'lab-hidden-proc': 'lab/junior/hidden-proc',
    'lab-integrity-check': 'lab/junior/integrity-check',
    'lab-history-analysis': 'lab/junior/history-analysis',
    'lab-rootkit-scan': 'lab/junior/rootkit-scan',
    'lab-open-ports': 'lab/junior/open-ports',
    'lab-cron-logs': 'lab/junior/cron-logs',
    'lab-timeline-files': 'lab/junior/timeline-files',
    'lab-ufw-basic': 'lab/junior/ufw-basic',
    'lab-auth-log': 'lab/junior/auth-log',
    'lab-suid-find': 'lab/junior/suid-find',
    'lab-hidden-files': 'lab/junior/hidden-files',
    # CHAOS JUNIOR
    'chaos-crypto-miner': 'chaos/junior/crypto-miner',
    'chaos-ssh-key-added': 'chaos/junior/ssh-key-added',
    'chaos-passwd-mod': 'chaos/junior/passwd-mod',
    'chaos-spam-webserver': 'chaos/junior/spam-webserver',
    'chaos-malicious-cron': 'chaos/junior/malicious-cron',
    'chaos-suspicious-traffic': 'chaos/junior/suspicious-traffic',
    'chaos-trojan-binary': 'chaos/junior/trojan-binary',
    'chaos-bashrc-backdoor': 'chaos/junior/bashrc-backdoor',
    # LAB MIDDLE
    'lab-memory-dump': 'lab/middle/memory-dump',
    'lab-static-binary': 'lab/middle/static-binary',
    'lab-auditd-rules': 'lab/middle/auditd-rules',
    'lab-fail2ban-ssh': 'lab/middle/fail2ban-ssh',
    'lab-network-analysis': 'lab/middle/network-analysis',
    'lab-weblog-advanced': 'lab/middle/weblog-advanced',
    'lab-inotify-watch': 'lab/middle/inotify-watch',
    'lab-auditd-advanced': 'lab/middle/auditd-advanced',
    'lab-tcpdump-analysis': 'lab/middle/tcpdump-analysis',
    'lab-process-dump': 'lab/middle/process-dump',
    'lab-postfix-analysis': 'lab/middle/postfix-analysis',
    'lab-ioc-scan': 'lab/middle/ioc-scan',
    'lab-journald': 'lab/middle/journald',
    'lab-tls-decrypt': 'lab/middle/tls-decrypt',
    'lab-metadata': 'lab/middle/metadata',
    'lab-zeek-logs': 'lab/middle/zeek-logs',
    'lab-pii-search': 'lab/middle/pii-search',
    'lab-incident-timeline': 'lab/middle/incident-timeline',
    # CHAOS MIDDLE
    'chaos-botnet': 'chaos/middle/botnet',
    'chaos-ransomware': 'chaos/middle/ransomware',
    'chaos-sqli': 'chaos/middle/sqli',
    'chaos-sudo-exploit': 'chaos/middle/sudo-exploit',
    'chaos-systemd-backdoor': 'chaos/middle/systemd-backdoor',
    'chaos-lfi-attack': 'chaos/middle/lfi-attack',
    'chaos-dirtycow': 'chaos/middle/dirtycow',
    'chaos-ldpreload': 'chaos/middle/ldpreload',
    'chaos-snmp-leak': 'chaos/middle/snmp-leak',
    'chaos-webshell': 'chaos/middle/webshell',
    'chaos-wordpress-backdoor': 'chaos/middle/wordpress-backdoor',
    'chaos-systemd-timer': 'chaos/middle/systemd-timer',
    # LAB SENIOR
    'lab-ir-fullcycle': 'lab/senior/ir-fullcycle',
    'lab-suricata-rules': 'lab/senior/suricata-rules',
    'lab-raw-memory': 'lab/senior/raw-memory',
    'lab-cuckoo-setup': 'lab/senior/cuckoo-setup',
    'lab-forensics-ext4': 'lab/senior/forensics-ext4',
    'lab-shellcode-analysis': 'lab/senior/shellcode-analysis',
    'lab-misp-query': 'lab/senior/misp-query',
    'lab-ossec-config': 'lab/senior/ossec-config',
    'lab-snort-lua': 'lab/senior/snort-lua',
    'lab-browser-forensics': 'lab/senior/browser-forensics',
    'lab-raid-recovery': 'lab/senior/raid-recovery',
    'lab-kernel-audit': 'lab/senior/kernel-audit',
    # CHAOS SENIOR
    'chaos-multistage-attack': 'chaos/senior/multistage-attack',
    'chaos-dns-tunnel': 'chaos/senior/dns-tunnel',
    'chaos-full-compromise': 'chaos/senior/full-compromise',
    'chaos-kernel-rootkit': 'chaos/senior/kernel-rootkit',
    'chaos-icmp-tunnel': 'chaos/senior/icmp-tunnel',
    'chaos-supplychain': 'chaos/senior/supplychain',
    'chaos-ransomware-key': 'chaos/senior/ransomware-key',
    'chaos-log4shell': 'chaos/senior/log4shell',
    'chaos-docker-escape': 'chaos/senior/docker-escape',
    'chaos-stego-image': 'chaos/senior/stego-image',
}

def extract_section(block, start_marker, end_marker=None):
    if end_marker:
        pattern = re.escape(start_marker) + r'\s*\n(.*?)(?:\n' + re.escape(end_marker) + r'|$)'
    else:
        pattern = re.escape(start_marker) + r'\s*\n(.*)'
    match = re.search(pattern, block, re.DOTALL)
    return match.group(1).strip() if match else ''
def clean_code(code):
    """Убирает shebang, если он уже есть, и лишние пустые строки в начале."""
    lines = code.splitlines()
    while lines and lines[0].strip() == '':
        lines.pop(0)
    if lines and lines[0].startswith('#!/bin/bash'):
        lines[0] = '#!/bin/bash'  # оставляем как есть
    else:
        lines.insert(0, '#!/bin/bash')
    return '\n'.join(lines) + '\n'

def get_difficulty(path):
    if '/junior/' in path:
        return 'beginner'
    elif '/middle/' in path:
        return 'intermediate'
    elif '/senior/' in path:
        return 'advanced'
    return 'beginner'

# Читаем весь текст
with open('scenarios.txt', 'r', encoding='utf-8') as f:
    raw = f.read()

# Разбиваем по строкам-разделителям (***, ___, --- длиной >= 5)
separator_pattern = re.compile(r'^[ *\-_]{5,}$', re.MULTILINE)
blocks = separator_pattern.split(raw)

for block in blocks:
    block = block.strip()
    if not block:
        continue

    # Ищем имя папки: первая строка, которая есть в словаре
    lines = block.splitlines()
    folder_name = None
    for line in lines:
        line_clean = line.strip()
        if line_clean in folder_to_path:
            folder_name = line_clean
            break
    if not folder_name:
        continue

    target_path = folder_to_path[folder_name]
    print(f"📁 {folder_name} -> {target_path}")

    # Извлекаем title: ищем строку 'title', затем следующая строка (даже если пустая, берём следующую непустую)
    title = ''
    title_idx = None
    for i, line in enumerate(lines):
        if line.strip() == 'title':
            title_idx = i
            break
    if title_idx is not None:
        # Берём следующую непустую строку после 'title'
        for j in range(title_idx+1, len(lines)):
            if lines[j].strip():
                title = lines[j].strip()
                break

    # Извлекаем description.md
    desc = extract_section(block, 'description.md', 'setup.sh')
    if not desc:
        desc = extract_section(block, 'description.md', 'break.sh')
    if not desc:
        # Может быть, description.md без следующего скрипта? Редко.
        desc = extract_section(block, 'description.md')

    # Извлекаем скрипты
    setup_code = extract_section(block, 'setup.sh', 'check.sh')
    break_code = extract_section(block, 'break.sh', 'check.sh')
    check_code = extract_section(block, 'check.sh')

    # Создаём директорию (она уже должна существовать, но на всякий случай)
    os.makedirs(target_path, exist_ok=True)

    # Записываем файлы
    with open(os.path.join(target_path, 'title'), 'w') as f:
        f.write(title)
    with open(os.path.join(target_path, 'description.md'), 'w') as f:
        f.write(desc)
    with open(os.path.join(target_path, 'difficulty'), 'w') as f:
        f.write(get_difficulty(target_path))

    if setup_code:
        with open(os.path.join(target_path, 'setup.sh'), 'w') as f:
            f.write(clean_code(setup_code))
        os.chmod(os.path.join(target_path, 'setup.sh'), 0o755)
    if break_code:
        with open(os.path.join(target_path, 'break.sh'), 'w') as f:
            f.write(clean_code(break_code))
        os.chmod(os.path.join(target_path, 'break.sh'), 0o755)
    if check_code:
        # Очищаем возможный мусор в начале check.sh (например, слово 'bash')
        check_clean = re.sub(r'^(bash\s*\n)?', '', check_code.strip())
        with open(os.path.join(target_path, 'check.sh'), 'w') as f:
            f.write(clean_code(check_clean))
        os.chmod(os.path.join(target_path, 'check.sh'), 0o755)

    # Файл id создадим позже, если надо, или оставим пустым. Пока можно создать пустой.
    # Если хочешь добавить id, нужно будет сопоставить, но ты сказал потом добавишь.
    # Пока закомментируем.

print("\n✅ Готово! Все сценарии разложены по папкам.")
