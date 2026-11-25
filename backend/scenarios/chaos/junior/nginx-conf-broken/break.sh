#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: nginx-conf-broken"
sudo sh -c 'echo "invalid_directive on;" >> /etc/nginx/nginx.conf'

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."