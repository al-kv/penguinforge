#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/rootkit_file.txt"

if [ ! -f "$EXPECTED_FILE" ]; then
    echo "Ожидаемое значение отсутствует."
    exit 1
fi
EXPECTED_PATH=$(cat "$EXPECTED_FILE")

if [ ! -f "$ANSWER_FILE" ]; then
    echo "Файл $ANSWER_FILE не найден."
    exit 1
fi
USER_PATH=$(tr -d '[:space:]' < "$ANSWER_FILE")

if [ "$USER_PATH" != "$EXPECTED_PATH" ]; then
    echo "Неверный путь."
    exit 1
fi

# Проверяем, что в сохранённом выводе rkhunter есть предупреждение об этом файле
if grep -qF "$(basename $EXPECTED_PATH)" /root/rkhunter_output.txt; then
    exit 0
else
    echo "В отчёте rkhunter файл не найден."
    exit 1
fi
