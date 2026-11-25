#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: disk_full_investigation"
rm -f /tmp/junk.bin /var/log/app.log /var/log/old_*.log.gz
rm -f /home/sandbox/report.txt

mkdir -p /var/log
dd if=/dev/zero of=/tmp/junk.bin bs=1M count=150 status=none
dd if=/dev/zero of=/var/log/app.log bs=1M count=80 status=none
dd if=/dev/zero of=/var/log/old_1.log.gz bs=1M count=30 status=none
dd if=/dev/zero of=/var/log/old_2.log.gz bs=1M count=30 status=none
dd if=/dev/zero of=/var/log/old_3.log.gz bs=1M count=30 status=none

cat > /home/sandbox/TASK.txt <<'TASKEOF'
Расследование инцидента "disk-full on web-prod1"

Шаги:
1. Определи текущее использование диска (df -h)
2. Найди топ-3 самых больших каталога (du -sh ... | sort -h)
3. Внутри них — конкретные файлы
4. Освободи ≥ 200 MB: удали мусор, усеки активные логи, сожми архивы
5. Напиши отчёт в /home/sandbox/report.txt:
   - Строка 1: имя самого большого файла
   - Строка 2: имя второго
   - Строка 3: имя третьего
TASKEOF

echo "🚨 Инцидент активирован"

echo "✅ Лабораторная среда готова к работе."