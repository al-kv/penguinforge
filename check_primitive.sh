#!/bin/bash
set -e
NAME="$1"
if [ -z "$NAME" ]; then
    echo "Использование: $0 <primitive_name>"
    exit 1
fi

cd ~/linux-mastery
source backend/venv/bin/activate

PRIM_PATH=$(find generator/static_primitives -name "${NAME}.yaml" -not -path '*/_broken/*' | head -1)
if [ -z "$PRIM_PATH" ]; then
    echo "!! Примитив $NAME не найден в generator/static_primitives/"
    exit 1
fi
echo "Найден: $PRIM_PATH"

TARGET="generator/primitives/${NAME}.yaml"
BACKUP=""

# Если такой уже есть в primitives/ — сохраняем
if [ -f "$TARGET" ]; then
    BACKUP=$(mktemp /tmp/prim-backup.XXXXXX.yaml)
    cp "$TARGET" "$BACKUP"
    echo "Существующий $TARGET сохранён в $BACKUP"
fi

# Копируем static → primitives (как делает generate_static_scenarios.py)
cp "$PRIM_PATH" "$TARGET"

TMP=$(mktemp -d /tmp/primtest.XXXXXX)
echo "Временная папка: $TMP"

# Composer теперь найдёт примитив в primitives/
python3 generator/composer.py --primitive "$NAME" --output "$TMP" 2>&1 | tail -2

# Восстанавливаем/удаляем временный файл в primitives/
if [ -n "$BACKUP" ]; then
    mv "$BACKUP" "$TARGET"
else
    rm -f "$TARGET"
fi

TMP_SCENARIO="$TMP/$NAME"
if [ ! -d "$TMP_SCENARIO" ]; then
    echo "!! composer не создал $TMP_SCENARIO"
    rm -rf "$TMP"
    exit 1
fi

echo "=== Прогон валидатора ==="
python3 generator/validator.py "$TMP_SCENARIO"
RC=$?

rm -rf "$TMP"

if [ $RC -eq 0 ]; then
    echo ""
    echo "✅ Сценарий $NAME прошёл валидацию"
    echo "   Теперь запусти: python3 generator/generate_static_scenarios.py"
else
    echo ""
    echo "❌ Сценарий $NAME упал в валидаторе"
    exit 1
fi
