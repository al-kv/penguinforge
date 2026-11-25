#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: file_permissions_investigation"
rm -rf /opt/myapp /home/sandbox/report.txt

mkdir -p /opt/myapp

# Файл 1: start.sh — не исполняемый (644 вместо 755)
cat > /opt/myapp/start.sh <<'EOF'
#!/bin/bash
echo "myapp starting"
cat /opt/myapp/config.yaml
cat /opt/myapp/secret.key
echo "myapp ready"
EOF
chmod 644 /opt/myapp/start.sh

# Файл 2: config.yaml — владелец root:root, 600 (сервисный юзер sandbox не читает)
cat > /opt/myapp/config.yaml <<'EOF'
app_name: myapp
port: 8080
log_level: info
EOF
chown root:root /opt/myapp/config.yaml
chmod 600 /opt/myapp/config.yaml

# Файл 3: secret.key — слишком открытые права (644 вместо 600)
echo "SUPER_SECRET_API_KEY=abc123xyz" > /opt/myapp/secret.key
chown sandbox:sandbox /opt/myapp/secret.key
chmod 644 /opt/myapp/secret.key

cat > /home/sandbox/TASK.txt <<'TASKEOF'
Инцидент: сервис myapp.service не стартует

Симптом: systemctl start myapp падает с "Permission denied".
Сервис запускается от пользователя sandbox.
Три файла в /opt/myapp/ имеют проблемы с правами или владельцем.

Требования (правильное состояние):
  /opt/myapp/start.sh     — исполняемый скрипт, права 755
  /opt/myapp/config.yaml  — владелец sandbox:sandbox, права 640
  /opt/myapp/secret.key   — права 600 (только владелец может читать)

Шаги расследования:
1. Посмотри права и владельцев: ls -la /opt/myapp/
2. Изучи детально: stat /opt/myapp/start.sh /opt/myapp/config.yaml /opt/myapp/secret.key
3. Проверь текущего пользователя: id
4. Исправь владельца: chown sandbox:sandbox /opt/myapp/config.yaml
5. Исправь права:
   - chmod 755 /opt/myapp/start.sh
   - chmod 640 /opt/myapp/config.yaml
   - chmod 600 /opt/myapp/secret.key
6. Проверь что скрипт запускается от sandbox:
   sudo -u sandbox /opt/myapp/start.sh
7. Напиши отчёт /home/sandbox/report.txt:
   - Строка 1: имя файла, у которого не хватало +x (start.sh)
   - Строка 2: имя файла, у которого был неверный владелец (config.yaml)
   - Строка 3: имя файла со слишком открытыми правами (secret.key)
TASKEOF

echo "🚨 Инцидент активирован"

echo "✅ Лабораторная среда готова к работе."