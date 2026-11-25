#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: resolv-broken"
sudo rm -f /etc/resolv.conf

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."