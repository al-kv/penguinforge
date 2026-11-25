#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: archive_gunzip_restore"
rm -f /home/sandbox/testfile.txt /home/sandbox/testfile.txt.gz
echo "Hello" > /home/sandbox/testfile.txt
gzip /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."