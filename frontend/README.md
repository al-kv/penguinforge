# Penguinforge (Frontend)

Фронтенд для **Penguinforge** — приложения для изучения команд и основ Linux.

## Live Demo

https://SanyBlagorodny.github.io/SF_SCAN/

## Стек

- React + Vite
- TypeScript
- TailwindCSS
- Zustand (state management)
- Axios (API)
- i18next (i18n)

## Возможности

- Страницы авторизации: `/login`, `/register`
- Кнопки соц-логина (OAuth redirect flow): Google / Yandex / VK / Telegram
- Обучение:
  - Карточки: `/flashcards`
  - Упражнения: `/exercises`
  - Аналитика: `/analytics`
- Детали команды + AI-объяснение: `/commands/:id`
- Переключение Light/Dark темы
- Переключение языка RU/EN

## Требования

- Node.js 18+ (рекомендуется)
- npm

## Установка

```bash
npm install
```

## Переменные окружения

Создайте файл `.env` в корне проекта (или задайте переменные окружения иным способом):

- `VITE_API_URL`
  - Базовый URL бэкенда, например: `http://localhost:5000`
  - Фронтенд отправляет API-запросы на `${VITE_API_URL}/api/...`
- `VITE_MOCK_API`
  - Если `true`, фронтенд использует in-browser mock adapter, и запросы идут на `/api/...`
  - Пример: `VITE_MOCK_API=true`

Пример `.env`:

```env
VITE_API_URL=http://localhost:5000
VITE_MOCK_API=false
```

## Запуск

### Разработка

```bash
npm run dev
```

### Сборка для production

```bash
npm run build
```

### Preview production-сборки

```bash
npm run preview
```

## Структура проекта

- `src/main.tsx` — точка входа приложения
- `src/App.tsx` — маршруты
- `src/pages/*` — страницы
- `src/components/*` — UI-компоненты
- `src/services/api.ts` — Axios-инстанс + (опционально) mock adapter
- `src/store/*` — Zustand-сторы
- `src/i18n.ts` — инициализация i18n
- `src/locales/*` — переводы
- `src/index.css` — Tailwind layers + переменные темы + стили glass UI

## Заметки для бэкенда

Заметки по интеграции с бэкендом (OAuth + необходимые эндпоинты) описаны в файле:

- `BACKEND_OAUTH.md`
комит