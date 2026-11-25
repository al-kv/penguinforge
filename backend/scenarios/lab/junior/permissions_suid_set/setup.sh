#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: permissions_suid_set"
rm -f /home/sandbox/testfile.txt
echo "content" > /home/sandbox/testfile.txt
chmod 755 /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."