#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: user-deleted"
id sandbox_user || sudo useradd -m sandbox_user
sudo userdel -r sandbox_user


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."