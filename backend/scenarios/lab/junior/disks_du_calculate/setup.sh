#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: disks_du_calculate"
rm -rf /home/sandbox/mydir /home/sandbox/output.txt
mkdir -p /home/sandbox/mydir
head -c 1024 /dev/zero > /home/sandbox/mydir/file1.txt
head -c 2048 /dev/zero > /home/sandbox/mydir/file2.txt

echo "✅ Лабораторная среда готова к работе."