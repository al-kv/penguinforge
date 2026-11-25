#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: hostname-broken"
echo broken-host > /etc/hostname

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."