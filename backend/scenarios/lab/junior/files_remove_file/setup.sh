#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: files_remove_file"
rm -f /home/sandbox/testfile.txt
echo "Hello" > /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."