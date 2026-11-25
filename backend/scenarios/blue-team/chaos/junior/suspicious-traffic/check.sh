#!/bin/bash
MARKER="/home/sandbox/.fixed_suspicious_traffic"

# Без маркерного файла задание не считается выполненным
if [ ! -f "$MARKER" ]; then
    echo "Создайте файл $MARKER после устранения угрозы."
    exit 1
fi

case "$name" in
  backdoor)
    if ! pgrep -f 'nc.*-e.*bash' >/dev/null && ! grep -q 'nc.*-e.*bash' /home/sandbox/.bashrc; then
        exit 0
    else
        echo "Бэкдор в .bashrc или процесс всё ещё активен."
        exit 1
    fi
    ;;
  miner)
    if ! pgrep -f xmrig >/dev/null && ! crontab -u sandbox -l 2>/dev/null | grep -q xmrig; then
        exit 0
    else
        echo "Майнер всё ещё работает или запись в crontab не удалена."
        exit 1
    fi
    ;;
  malicious_cron)
    if ! sudo crontab -l 2>/dev/null | grep -q '10.99.99.99\|/tmp/.update.sh' && [ ! -f /tmp/.update.sh ]; then
        exit 0
    else
        echo "Вредоносное cron-задание не удалено."
        exit 1
    fi
    ;;
  passwd_backdoor)
    if ! grep -q '^backdoor:' /etc/passwd; then
        exit 0
    else
        echo "Пользователь backdoor не удалён из /etc/passwd."
        exit 1
    fi
    ;;
  spam)
    if ! pgrep -f mailer.php >/dev/null && [ ! -f /var/www/html/mailer.php ]; then
        exit 0
    else
        echo "Спам-скрипт не остановлен или не удалён."
        exit 1
    fi
    ;;
  ssh_key)
    if ! grep -q 'evil@hacker' /home/sandbox/.ssh/authorized_keys 2>/dev/null; then
        exit 0
    else
        echo "Вредоносный SSH-ключ не удалён."
        exit 1
    fi
    ;;
  suspicious_traffic)
    if ! pgrep -f '/tmp/.malicious.sh' >/dev/null && [ ! -f /tmp/.malicious.sh ] &&        ! sudo iptables -L OUTPUT -n | grep -q '198.51.100.77'; then
        exit 0
    else
        echo "Подозрительный трафик не остановлен, скрипт не удалён или правило iptables всё ещё на месте."
        exit 1
    fi
    ;;
  trojan)
    if file /bin/ls | grep -q 'ELF' && ! strings /bin/ls | grep -q 'evil.local' && [ ! -f /tmp/fake_ls ]; then
        exit 0
    else
        echo "Утилита ls не восстановлена или вредоносный файл не удалён."
        exit 1
    fi
    ;;
esac
