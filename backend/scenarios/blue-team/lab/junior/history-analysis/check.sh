#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/malicious_url.txt"

if [ ! -f "$EXPECTED_FILE" ]; then
    echo "Ожидаемое значение не найдено."
    exit 1
fi
EXPECTED_URL=$(cat "$EXPECTED_FILE")

if [ ! -f "$ANSWER_FILE" ]; then
    echo "Файл $ANSWER_FILE не найден."
    exit 1
fi
USER_URL=$(tr -d '[:space:]' < "$ANSWER_FILE")

if [ "$USER_URL" == "$EXPECTED_URL" ]; then
    # Проверяем, что URL действительно присутствует в истории жертвы
    if grep -qF "$EXPECTED_URL" /home/victim/.bash_history; then
        exit 0
    else
        echo "URL не найден в истории команд."
        exit 1
    fi
else
    echo "Неверный URL."
    exit 1
fi
