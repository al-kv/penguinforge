# PenguinForge Frontend — архитектура

Три столпа проекта: **UI** · **UX** · **структура**. Дизайн-токены — в [DESIGN.md](./DESIGN.md).

## Дерево каталогов

```
frontend/src/
├── pages/              # Экраны (1 файл ≈ 1 роут или группа роутов)
├── components/
│   ├── Common/         # ForgeIcons, Spinner, PageListHero, ThemeSelector…
│   ├── Layout/         # Layout, Sidebar, Header
│   ├── Auth/           # ProtectedRoute, AuthBootstrap
│   ├── landing/        # Только лендинг
│   ├── generator/      # Конструктор сценариев
│   └── Dashboard/      # Графики аналитики
├── services/
│   └── api.ts          # Axios, все REST-вызовы, типы
├── store/              # Zustand: auth, theme, toast, dashboard
├── utils/              # sandbox*, generator, forgeBadges, auth*
├── data/               # careerPaths и статика
├── locales/            # i18n ru/en
├── index.css           # Дизайн-система (forge-*)
└── App.tsx             # Маршруты
```

## Маршруты (кратко)

| Зона | Пути |
|------|------|
| Публичное | `/`, `/login`, `/register`, `/privacy` |
| Обучение | `/learning`, `/flashcards/*`, `/paths/:slug` |
| Практика | `/exercises`, `/lab`, `/chaos`, `/terminal`, `/daily`, `/blue-team`, `/generator` |
| Справочник | `/commands`, `/man`, `/commands/:id` |
| Профиль | `/profile`, `/analytics` |

Полный список — `App.tsx`.

## Паттерны по доменам

### Песочница (Lab, Chaos, Terminal, SandboxModal)

- API: `sandboxApi` в `services/api.ts`
- Терминал: `@xterm/xterm`, `utils/sandboxTerminalWs.ts`, `utils/sandboxXtermLayout.ts`
- Помощник: `components/TutorPanel.tsx`, `utils/sandboxTerminalText.ts`
- Общая модалка: `components/SandboxModal.tsx`

### Списки (Commands, Exercises, BlueTeam)

- Карточки: `forge-glass-card`
- Шапка: `PageListHero` (без тяжёлого 3D)
- Фильтры: sidebar + `forge-panel`

### Лендинг

- `pages/Landing.tsx` + `components/landing/*`
- 3D допустим только здесь, с `prefers-reduced-motion`

## Куда класть новое

| Задача | Куда |
|--------|------|
| Новая страница | `pages/X.tsx` + роут в `App.tsx` + пункт в `Sidebar.tsx` |
| Новый API | `services/api.ts` → `*Api.method()` |
| Переиспользуемая кнопка/панель | `components/Common/` |
| Стили темы | `index.css` (:root / theme-*) |
| Хук с логикой страницы | `hooks/useSandboxSession.ts` (создавать при выносе) |

## Технический долг (планово, не в каждом PR)

- `Lab.tsx` / `Chaos.tsx` — большое дублирование → общий хук/обёртка sandbox-страницы
- `Exercises.tsx` — очень большой файл → разбить на подкомпоненты
- `services/api.ts` — разбить на модули (`api/sandbox.ts`, `api/exercises.ts`) при росте
- `pages/Auth.jsx` — дубликат, удалить если не используется

## Команды

```bash
cd frontend
npm run dev      # разработка
npx tsc --noEmit # проверка типов
```
