#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: hosts-broken"
sudo sed -i '/127.0.0.1 localhost/d' /etc/hosts

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."