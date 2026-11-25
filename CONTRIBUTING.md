# Как помочь проекту

## Сообщить об ошибке
Откройте issue: что делали, что ожидали, что получилось. Для лаб — id сценария.

## Прислать правку
1. Форк репозитория, затем ветка от main (fix/... или feat/...).
2. Бэкенд: cd backend && flake8 . && pytest tests/ -v
3. Фронтенд: cd frontend && npx tsc --noEmit && npm run build
4. Pull request в main. Одно изменение на один PR.

## Добавить сценарий
Папка: backend/scenarios/<трек>/<уровень>/<id>/

Файлы:
- metadata.yaml — описание;
- setup.sh — готовит окружение;
- break.sh — ломает;
- check.sh — проверяет решение (код возврата 0 = решено);
- fix.sh — эталонное исправление;
- solve.sh — авторешение для тестов.

Пример metadata.yaml:

~~~yaml
id: my_scenario
title: "Короткое название"
difficulty: middle
difficulty_rank: 30
sandbox_type: null
requires_systemd: false
required_capabilities: []
description: "Что сломано и что нужно починить."
~~~

## Хорошие первые задачи
Метка good first issue: опечатки в документации, переводы, новые junior-сценарии, тесты.
