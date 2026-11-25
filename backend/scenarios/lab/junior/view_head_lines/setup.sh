#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: view_head_lines"
rm -f /home/sandbox/source.txt /home/sandbox/output.txt
seq 1 10 | sed 's/^/line/' > /home/sandbox/source.txt

echo "✅ Лабораторная среда готова к работе."