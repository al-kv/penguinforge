#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: permissions_chown_change"
rm -f /home/sandbox/testfile.txt
echo "content" > /home/sandbox/testfile.txt
sudo chown sandbox:sandbox /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."