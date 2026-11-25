#!/bin/bash
# ============================================
# Проверка сценария: Создай нового пользователя с именем sandbox_user, домашним каталогом /home/sandbox_user и оболочкой /bin/bash с помощью useradd. Установи пароль через chpasswd.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай нового пользователя с именем sandbox_user, домашним каталогом /home/sandbox_user и оболочкой /bin/bash с помощью useradd. Установи пароль через chpasswd."
if id sandbox_user > /dev/null 2>&1; then
  if [ "$(getent passwd sandbox_user | cut -d: -f6)" = "/home/sandbox_user" ]; then
    echo "Пользователь создан"
    exit 0
  fi
fi
echo "Пользователь не создан или домашний каталог неверен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC