#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: disk-full-files"
sudo fallocate -l 100M target.txt

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."