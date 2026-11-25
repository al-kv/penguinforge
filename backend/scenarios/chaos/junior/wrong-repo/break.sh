#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: wrong-repo"
echo "deb http://invalid.repo/ubuntu focal main" | sudo tee -a /etc/apt/sources.list


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."