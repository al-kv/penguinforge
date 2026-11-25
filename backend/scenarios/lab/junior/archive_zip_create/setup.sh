#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: archive_zip_create"
rm -f /home/sandbox/testfile.txt /home/sandbox/archive.tar.gz.zip
echo "Hello" > /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."