#!/bin/bash
set -e
# Распаковываем архив во временный каталог
rm -rf /tmp/restore
mkdir -p /tmp/restore
tar -xzf /tmp/backup.tar.gz -C /tmp/restore

# Восстанавливаем каталог
mkdir -p /opt/project/config
cp -r /tmp/restore/config/* /opt/project/config/

# Воссоздаём повреждённый файл
echo "db_host=localhost" > /opt/project/config/db.conf

# Воссоздаём отсутствующие файлы
echo "cache_size=256" > /opt/project/config/cache.conf
echo "feature_x=enabled" > /opt/project/config/features.conf

cat > /home/sandbox/report.txt <<'REPEOF'
Missing from archive: cache.conf and features.conf
Corrupted file: db.conf (was CORRUPTED_BACKUP_DATA)
Total files restored: 5
REPEOF

