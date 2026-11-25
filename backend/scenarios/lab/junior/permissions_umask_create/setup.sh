#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: permissions_umask_create"
rm -f /home/sandbox/testfile.txt
umask 0022

echo "✅ Лабораторная среда готова к работе."