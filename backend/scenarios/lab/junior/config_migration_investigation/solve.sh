#!/bin/bash
set -e
mkdir -p /opt/new/conf/app /opt/new/conf/db /opt/new/conf/cache /opt/new/conf/secrets

# app/
cp /opt/legacy/conf/app.ini /opt/new/conf/app/main.conf
cp /opt/legacy/conf/app-logging.ini /opt/new/conf/app/logging.conf

# db/ — без пароля
grep -v "^password=" /opt/legacy/conf/database.ini > /opt/new/conf/db/main.conf

# cache/ — объединяем redis.ini и cache-size.ini
cat /opt/legacy/conf/redis.ini /opt/legacy/conf/cache-size.ini > /opt/new/conf/cache/main.conf

# secrets/.env
echo "DB_PASSWORD=S3CR3T_P@SS" > /opt/new/conf/secrets/.env
chmod 600 /opt/new/conf/secrets/.env

cat > /home/sandbox/report.txt <<'REPEOF'
Secrets file: /opt/new/conf/secrets/.env
Password was in: database.ini
Total files: 5
REPEOF

