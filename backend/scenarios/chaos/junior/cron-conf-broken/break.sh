#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: cron-conf-broken"
sudo mkdir -p /etc/cron.d
sudo touch /etc/cron.d/mycron
sudo chmod 600 /etc/cron.d/mycron


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."