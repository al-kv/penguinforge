#!/bin/bash
set -e
rm -f /tmp/junk.bin
rm -f /var/log/old_*.log.gz
truncate -s 0 /var/log/app.log

cat > /home/sandbox/report.txt <<'REPORTEOF'
/tmp/junk.bin — 150 MB — мусорный файл, удалён
/var/log/app.log — 80 MB — активный лог, усечён
/var/log/old_*.log.gz — 90 MB — старые архивы, удалены
REPORTEOF

