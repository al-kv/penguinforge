#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/suspicious_port.txt"

if [ ! -f "$EXPECTED_FILE" ]; then echo "Ошибка окружения."; exit 1; fi
EXPECTED=$(cat "$EXPECTED_FILE")
USER_ANSWER=$(tr -d '[:space:]' < "$ANSWER_FILE" 2>/dev/null)

if [ "$USER_ANSWER" != "$EXPECTED" ]; then
    echo "Неверный ответ."
    exit 1
fi

PORT=$(echo "$EXPECTED" | cut -d: -f4)
if grep -q ":$PORT " /root/ss_dump.txt; then
    exit 0
else
    echo "Порт не найден в сохранённом состоянии."
    exit 1
fi
