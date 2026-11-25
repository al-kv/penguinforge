#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: cron-stopped"
sudo service cron stop

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."