#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: group-missing"
getent group mygroup || sudo groupadd mygroup
sudo groupdel mygroup


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."