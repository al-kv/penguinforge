#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: dns-broken"
sudo sh -c 'echo "nameserver 127.0.0.1" > /etc/resolv.conf'

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."