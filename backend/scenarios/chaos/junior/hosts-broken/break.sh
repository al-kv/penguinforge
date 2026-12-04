#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: hosts-broken"
sudo sh -c 'grep -v "127.0.0.1 localhost" /etc/hosts > /etc/hosts.tmp && cat /etc/hosts.tmp > /etc/hosts && rm -f /etc/hosts.tmp'

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."