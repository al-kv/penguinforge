#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/hidden_process.txt"

if [ ! -f "$EXPECTED_FILE" ]; then
    echo "Ошибка окружения: нет ожидаемых значений."
    exit 1
fi
EXPECTED=$(cat "$EXPECTED_FILE")

if [ ! -f "$ANSWER_FILE" ]; then
    echo "Файл $ANSWER_FILE не найден."
    exit 1
fi
USER_ANSWER=$(tr -d '[:space:]' < "$ANSWER_FILE")

if [ "$USER_ANSWER" != "$EXPECTED" ]; then
    echo "Ответ не совпадает."
    exit 1
fi

# Извлекаем имя и порт
NAME=$(echo "$EXPECTED" | cut -d: -f2)
PORT=$(echo "$EXPECTED" | cut -d: -f4)

# Проверяем по дампам:
# 1. В ss_dump есть слушающий сокет на этом порту
grep -P ":$PORT\s" /root/ss_dump.txt | grep -q LISTEN || {
    echo "В дампах ss нет слушающего порта $PORT."
    exit 1
}

# 2. В ps_dump есть процесс с подменённым comm = NAME
awk -v name="$NAME" '$2 == name { found=1 } END { exit !found }' /root/ps_dump.txt || {
    echo "В дампах ps нет процесса с именем $NAME."
    exit 1
}

exit 0
