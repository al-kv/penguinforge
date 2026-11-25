#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: apt-locked"
sudo touch /var/lock/app.lock

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."