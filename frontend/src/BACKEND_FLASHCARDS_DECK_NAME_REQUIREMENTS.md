# Требования к бэкенду: API Flashcards (deck_name)

## Контекст
Фронтенд теперь поддерживает отображение названия колоды карточек. Необходимо обновить бэкенд для передачи этого поля.

## Текущее состояние
Сейчас API `/api/flashcards/` возвращает массив карточек напрямую:
```json
[
  { "id": "101", "question": "...", "answer": "..." },
  { "id": "102", "question": "...", "answer": "..." }
]
```

## Требуемый формат ответа

### Основной эндпоинт: GET /api/flashcards/

Нужно возвращать объект с метаданными колоды и массивом карточек:

```json
{
  "deck_name": "Linux Основы",
  "deck_id": "linux-basics-01",
  "total": 10,
  "cards": [
    {
      "id": "101",
      "question": "What does 'ls -la' do?",
      "question_ru": "Что делает команда 'ls -la'?",
      "answer": "Lists all files (including hidden) with detailed info.",
      "answer_ru": "Показывает все файлы (включая скрытые) с подробной информацией."
    },
    {
      "id": "102",
      "question": "What does 'chmod 755 script.sh' do?",
      "question_ru": "Что делает команда 'chmod 755 script.sh'?",
      "answer": "Sets permissions: owner rwx, group rx, others rx.",
      "answer_ru": "Выставляет права: владелец rwx, группа rx, остальные rx."
    }
  ]
}
```

### Поля ответа

| Поле | Тип | Обязательное | Описание |
|------|-----|--------------|----------|
| `deck_name` | string | Да | Название колоды для отображения (например, "Linux Основы", "Shell Advanced", "Networking Basics") |
| `deck_id` | string | Нет | Уникальный идентификатор колоды |
| `total` | integer | Да | Общее количество карточек в колоде |
| `cards` | array | Да | Массив карточек для изучения |

### Альтернативные названия полей (поддерживаются фронтом)
- Вместо `deck_name` можно использовать `deck_title`
- Вместо `cards` можно использовать `items`

## Дополнительные эндпоинты

### GET /api/flashcards/?limit=20&skip_reviewed=true

Этот эндпоинт для получения новых карточек при продолжении обучения. 

**Требуемый формат:** аналогичен основному эндпоинту

```json
{
  "deck_name": "Linux Основы",
  "total": 20,
  "cards": [...]
}
```

### GET /api/flashcards/stats (опционально)

Если есть отдельный эндпоинт для статистики, желательно также добавить:

```json
{
  "deck_name": "Linux Основы",
  "total_cards": 50,
  "due_today": 10,
  "completed": 40
}
```

## Логика определения колоды

### Вариант 1: Одна колода на уровень
Привязать колоду к `current_level` пользователя:
- `BEGINNER` → "Linux Основы"
- `JUNIOR` → "Shell и Файловая система"  
- `MIDDLE` → "Сетевые команды"
- `SENIOR` → "Администрирование и Безопасность"

### Вариант 2: Тематические колоды
Колоды по темам независимо от уровня:
- "Основы командной строки"
- "Файловая система"
- "Права доступа"
- "Процессы"
- "Сеть и коммуникации"
- "Текстовая обработка"

### Вариант 3: Прогрессивные колоды
Несколько колод на каждый уровень с прогрессией:
- "Linux Основы: Введение"
- "Linux Основы: Продвинутые команды"
- "Linux: Системное администрирование"

## Модель данных (пример)

```python
class FlashcardDeck:
    id: str              # уникальный ID
    name: str            # название для отображения
    name_ru: str         # русское название
    level: str           # уровень сложности (beginner, junior, middle, senior)
    category: str        # категория (file, networking, process, etc.)
    order: int           # порядок в прогрессии
    total_cards: int     # всего карточек в колоде

class Flashcard:
    id: str
    deck_id: str         # связь с колодой
    question: str
    question_ru: str
    answer: str
    answer_ru: str
    difficulty: str      # beginner, intermediate, advanced
```

## Пример SQL-миграции

```sql
-- Создание таблицы колод
CREATE TABLE flashcard_decks (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    name_ru VARCHAR(255),
    level VARCHAR(32),
    category VARCHAR(64),
    display_order INT DEFAULT 0
);

-- Добавление колонки deck_id в flashcards
ALTER TABLE flashcards ADD COLUMN deck_id VARCHAR(64);

-- Связь с decks
UPDATE flashcards SET deck_id = 'linux-basics-01' WHERE deck_id IS NULL;

-- Индекс для быстрой выборки
CREATE INDEX idx_flashcards_deck_id ON flashcards(deck_id);
```

## Проверка реализации

После обновления бэкенда проверить:

```bash
curl -H "Authorization: Bearer TOKEN" \
  https://api.penguinforge.ru/api/flashcards/ | jq
```

Ожидаемый ответ:
```json
{
  "deck_name": "Linux Основы",
  "total": 10,
  "cards": [...]
}
```

## Обратная совместимость

Фронтенд поддерживает оба формата:
- Если ответ — массив (старый формат): работает как раньше, название колоды не показывается
- Если ответ — объект с `deck_name`: показывается название колоды

Можно безопасно мигрировать, не ломая текущих пользователей.

## Связанные файлы фронтенда

- `frontend/src/pages/Flashcards.tsx` — основная логика
- `frontend/src/services/api.ts` — mock-адаптер (уже обновлен)

## Вопросы для обсуждения

1. Как определяется текущая колода для пользователя?
2. Может ли у пользователя быть несколько активных колод?
3. Нужно ли хранить прогресс по каждой колоде отдельно?
4. Есть ли планы на пользовательские колоды?

---

**Статус:** Ожидает реализации на бэкенде
**Приоритет:** Средний (улучшение UX)
