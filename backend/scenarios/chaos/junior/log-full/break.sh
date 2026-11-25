#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: log-full"
sudo fallocate -l 100M /home/sandbox/target.log

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."