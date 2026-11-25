#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: permissions_acl_set"
rm -f /home/sandbox/testfile.txt /home/sandbox/output.txt
echo "test content" > /home/sandbox/testfile.txt
chmod 600 /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."