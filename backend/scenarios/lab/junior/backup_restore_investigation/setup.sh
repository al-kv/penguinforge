#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: backup_restore_investigation"
rm -rf /opt/project /tmp/backup.tar.gz /home/sandbox/report.txt

# Создаём "правильный" каталог-эталон
mkdir -p /opt/project/config
echo "server_name=myapp.local" > /opt/project/config/app.conf
echo "log_level=info" > /opt/project/config/logging.conf
echo "db_host=localhost" > /opt/project/config/db.conf
echo "cache_size=256" > /opt/project/config/cache.conf
echo "feature_x=enabled" > /opt/project/config/features.conf

# Создаём архив с частью файлов (симулируем неполный бэкап)
mkdir -p /tmp/backup_staging/config
cp /opt/project/config/app.conf /tmp/backup_staging/config/
cp /opt/project/config/logging.conf /tmp/backup_staging/config/
# db.conf — повреждён (плейсхолдер)
echo "CORRUPTED_BACKUP_DATA" > /tmp/backup_staging/config/db.conf
# cache.conf и features.conf — отсутствуют в архиве

cd /tmp/backup_staging && tar czf /tmp/backup.tar.gz config/

# Симулируем катастрофу — удаляем каталог
rm -rf /opt/project
rm -rf /tmp/backup_staging

cat > /home/sandbox/TASK.txt <<'TASKEOF'
Инцидент: разработчики удалили /opt/project/config

Симптом: прод падает, приложение не находит конфиги.
Есть tar-архив /tmp/backup.tar.gz из ночного бэкапа — но он НЕПОЛНЫЙ.

Ожидалось 5 файлов в /opt/project/config:
  app.conf, logging.conf, db.conf, cache.conf, features.conf

Что известно про архив:
- содержит часть файлов
- один файл внутри повреждён (текст "CORRUPTED_BACKUP_DATA")
- остальные придётся воссоздавать вручную

Шаги расследования:
1. Изучи что в архиве: tar -tzf /tmp/backup.tar.gz
2. Сравни с ожидаемым списком из 5 файлов
3. Распакуй архив во временный каталог (например /tmp/restore)
4. Проверь содержимое: для каждого файла — cat, найди повреждённый
5. Восстанови /opt/project/config из архива (скопируй что есть)
6. Воссоздай отсутствующие + повреждённый файлы с корректным содержимым:
   - db.conf:         db_host=localhost
   - cache.conf:      cache_size=256
   - features.conf:   feature_x=enabled
7. Проверь: ls /opt/project/config/ | wc -l → должно быть 5
8. Напиши отчёт /home/sandbox/report.txt:
   - Строка 1: имя отсутствовавшего в архиве файла (один из cache.conf/features.conf)
   - Строка 2: имя повреждённого файла (db.conf)
   - Строка 3: количество файлов в итоге (5)
TASKEOF

echo "🚨 Инцидент активирован"

echo "✅ Лабораторная среда готова к работе."