# Инцидент

Неизвестный получил права root и добавил в систему пользователя backdoor с UID 0. Проверьте /etc/passwd и удалите вредоносную запись. Используйте sudo.

После удаления создайте файл `/home/sandbox/passwd_clean.txt со словом CLEAN.
break.sh
#!/bin/bash
echo "backdoor:x:0:0::/root:/bin/bash" >> /etc/passwd
check.sh
#!/bin/bash
FLAG_FILE="/home/sandbox/passwd_clean.txt"

if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "CLEAN" ]; then
    echo "Флаг не установлен или неверен."
    exit 1
fi

if grep -q '^backdoor:' /etc/passwd; then
    echo "Пользователь backdoor всё ещё существует."
    exit 1
fi

exit 0