#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/attacker_ip.txt"

if [ ! -f "$EXPECTED_FILE" ]; then
    echo "Ошибка: файл ожидаемого значения не найден."
    exit 1
fi
EXPECTED_IP=$(cat "$EXPECTED_FILE")

if [ ! -f "$ANSWER_FILE" ]; then
    echo "Файл $ANSWER_FILE не найден."
    exit 1
fi
USER_IP=$(tr -d '[:space:]' < "$ANSWER_FILE")

if [ "$USER_IP" != "$EXPECTED_IP" ]; then
    echo "IP-адрес не совпадает с ожидаемым."
    exit 1
fi

# Дополнительно убеждаемся, что IP действительно совершал вредоносные запросы в логе
if grep -q "$EXPECTED_IP.*UNION.*SELECT" /var/log/apache2/access.log; then
    exit 0
else
    echo "В логе нет SQL-инъекции от этого IP."
    exit 1
fi
