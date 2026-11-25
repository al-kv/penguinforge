#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: config_migration_investigation"
rm -rf /opt/legacy /opt/new /home/sandbox/report.txt /home/sandbox/EXPECTED_STRUCTURE.txt

mkdir -p /opt/legacy/conf

# Плоская старая структура
cat > /opt/legacy/conf/app.ini <<'EOF'
[app]
name=myapp
version=1.0
EOF

cat > /opt/legacy/conf/app-logging.ini <<'EOF'
[logging]
level=info
file=/var/log/myapp.log
EOF

cat > /opt/legacy/conf/database.ini <<'EOF'
[db]
host=localhost
port=5432
user=admin
password=S3CR3T_P@SS
database=myapp_db
EOF

cat > /opt/legacy/conf/redis.ini <<'EOF'
[redis]
host=localhost
port=6379
ttl=3600
EOF

cat > /opt/legacy/conf/cache-size.ini <<'EOF'
[cache]
size=256
backend=redis
EOF

# Файл-эталон с ожидаемой структурой
cat > /home/sandbox/EXPECTED_STRUCTURE.txt <<'EXPEOF'
/opt/new/conf/app/main.conf
/opt/new/conf/app/logging.conf
/opt/new/conf/db/main.conf
/opt/new/conf/cache/main.conf
/opt/new/conf/secrets/.env
EXPEOF

cat > /home/sandbox/TASK.txt <<'TASKEOF'
Инцидент: старая структура конфигов мешает деплою

Симптом: деплой-скрипт ожидает модульную структуру конфигов,
а сейчас все файлы лежат плоско в /opt/legacy/conf/.

Требуется реорганизация в /opt/new/conf/ по эталону
/home/sandbox/EXPECTED_STRUCTURE.txt:

  /opt/new/conf/app/main.conf        ← из app.ini
  /opt/new/conf/app/logging.conf     ← из app-logging.ini
  /opt/new/conf/db/main.conf         ← из database.ini, но БЕЗ пароля
  /opt/new/conf/cache/main.conf      ← объединить redis.ini + cache-size.ini
  /opt/new/conf/secrets/.env         ← только пароль: DB_PASSWORD=S3CR3T_P@SS, chmod 600

ВАЖНО: пароль БД (S3CR3T_P@SS) не должен остаться ни в одном
файле в /opt/new/conf/, кроме secrets/.env.

Шаги:
1. Изучи эталон: cat /home/sandbox/EXPECTED_STRUCTURE.txt
2. Изучи исходники: ls -la /opt/legacy/conf/ && cat каждый
3. Создай структуру каталогов в /opt/new/conf/
4. Перенеси / преобразуй файлы:
   - .ini → .conf (формат содержимого оставь секционным как есть)
   - database.ini → db/main.conf, УБРАТЬ строку password=...
   - redis.ini + cache-size.ini → cache/main.conf (оба раздела в одном)
5. Создай /opt/new/conf/secrets/.env с DB_PASSWORD=... и chmod 600
6. Проверь что пароль не утёк: grep -r "S3CR3T_P@SS" /opt/new/conf/
   — должно найтись только в secrets/.env
7. Напиши отчёт /home/sandbox/report.txt:
   - Строка 1: путь к .env файлу (/opt/new/conf/secrets/.env)
   - Строка 2: имя файла где раньше был пароль (database.ini)
   - Строка 3: слово "5" (всего файлов в /opt/new/conf/)
TASKEOF

echo "🚨 Инцидент активирован"

echo "✅ Лабораторная среда готова к работе."