# Инцидент
С IP-адреса сервера идёт массовая рассылка спама. В корне веб-сервера (`/var/www/html/mailer.php`) обнаружен вредоносный PHP-скрипт, бесконечно отправляющий письма.
Ваши действия (от sandbox с sudo):
1. Остановите процесс, запустивший спам-рассылку.
2. Удалите скрипт /var/www/html/mailer.php.
3. Временно заблокируйте исходящий SMTP-трафик (порт 25) с помощью iptables.
4. Создайте файл `/home/sandbox/spam_blocked.txt` со словом `BLOCKED`.
Примечание: для блокировки можно использовать DROP или REJECT.
break.sh
#!/bin/bash
cat > /var/www/html/mailer.php << 'EOF'
<?php
while(true) {
    mail("victim@example.com", "Spam", "Buy cheap pills!");
    sleep(1);
}
?>
EOF
# Запускаем от www-data
sudo -u www-data nohup php /var/www/html/mailer.php &>/dev/null &
disown
check.sh
#!/bin/bash
FLAG_FILE="/home/sandbox/spam_blocked.txt"

if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "BLOCKED" ]; then
    echo "Флаг не установлен или неверен."
    exit 1
fi

if pgrep -f mailer.php > /dev/null; then
    echo "Процесс mailer.php всё ещё активен."
    exit 1
fi

if [ -f /var/www/html/mailer.php ]; then
    echo "Файл скрипта не удалён."
    exit 1
fi

# Проверяем блокировку порта 25 (принимаем DROP и REJECT)
if ! sudo iptables -L OUTPUT -n | grep -qE 'dpt:25\s+(DROP|REJECT)'; then
    echo "Правило для блокировки SMTP не найдено."
    exit 1
fi

exit 0