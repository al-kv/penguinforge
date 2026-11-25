#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: nginx-stopped"
sudo service nginx stop

echo "✅ Поломка активирована. Теперь система в неисправном состоянии."