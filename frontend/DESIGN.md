# PenguinForge Design System

> Эталоны: [Remix](https://remix.run/) (стекло, таблицы, спокойный SaaS) · [Refero Styles](https://styles.refero.design/) · [Higgsfield](https://higgsfield.ai/) (медиа, опционально)

## UX важнее wow

1. Рабочие экраны — читаемость, скорость, предсказуемость.
2. 3D / canvas / video — в основном лендинг; в app — выключено или `prefers-reduced-motion`.
3. Hover-glow только на **интерактивных** элементах, не на каждой панели.
4. Заголовки в приложении — сплошной цвет, без rainbow-анимации.

## Шрифты

| Роль | Семейство | Класс | Использование |
|------|-----------|-------|---------------|
| Display | **Syne** 500–800 | `.forge-display` | Заголовки hero, page-title, карточки уровней |
| Body | **Inter** 400–700 | (body) | Текст, кнопки, формы |
| Mono | **JetBrains Mono** | `.forge-mono` | Терминал, код, номера заданий |

### Шкала типографики (CSS-переменные)

| Token | Size | Line-height |
|-------|------|-------------|
| `--text-xs` | 0.6875rem | 1.45 |
| `--text-sm` | 0.8125rem | 1.5 |
| `--text-base` | 0.9375rem | 1.55 |
| `--text-lg` | 1.125rem | 1.5 |
| `--text-xl` | 1.25rem | 1.35 |
| `--text-2xl` | 1.5rem | 1.25 |
| `--text-3xl` | clamp(1.75rem, 4vw, 2.25rem) | 1.15 |
| `--text-hero` | clamp(2.75rem, 7.5vw, 5rem) | 0.92 |

## Цвета и темы

Шесть тем на `html.theme-*` (id в коде → подпись в UI):

| id | Подпись | Палитра |
|----|---------|---------|
| `mist` | **Туманная** (по умолчанию) | slate · peach · coral |
| `purple` | **Горная** | слива · оранжевый закат |
| `cosmic` | **Космическая** | ночь · неоновый циан |
| `neon` | **Неоновая** | web3 · розово-оранжевый |
| `zen` | **Онсэн** | charcoal · терракота |
| `marble` | **Техно** | charcoal · cyan · amber |

Метаданные подписей: `store/themeStore.ts` → `THEME_META`.

Все цвета — только через CSS-переменные в `src/index.css`. Не хардкодить hex в компонентах.

### Семантика

- `--text-primary` / `--text-secondary` — текст
- `--icon-accent` / `--icon-accent-soft` — акцент, иконки, чипы
- `--glass-*` — стекло (surface, border, highlight, shadow)
- `--btn-gradient` / `--btn-text` — primary CTA
- `--status-ok|warn|error` — статусы
- `--level-junior|middle|senior` — сложность
- `--glow-color` / `--mesh-1|2|3` — фон, свечение

## Компоненты

| Класс | Назначение |
|-------|------------|
| `forge-btn-primary` | Главный CTA + стрелка `.forge-btn-arrow` |
| `forge-btn-secondary` | Вторичная кнопка |
| `forge-btn-ghost` | Текстовая кнопка |
| `forge-panel` / `landing-panel` | Стеклянная панель |
| `forge-glass-card` | Карточки списков (упражнения, команды) |
| `forge-tabs` / `forge-tab` | Вкладки |
| `forge-chip` | Бейджи сложности |
| `forge-link` + `IconArrowRight` | Ссылка со стрелкой |
| `forge-table-wrap` + `forge-table` | Glass-таблицы (Remix-style) |
| `forge-eyebrow` | Надзаголовок секции |
| `forge-alert--error|ok` | Алерты |

## Стрелки и иконки

- Все иконки — SVG из `components/Common/ForgeIcons.tsx`
- Кнопки CTA: `<IconArrowRight className="forge-btn-arrow" />` (не символ `→`)
- Навигация: `IconChevronRight`, `IconChevronDown`
- Внешние ссылки: `IconExternal`

## Медиа и 3D

| Ассет | Путь | Компонент |
|-------|------|-----------|
| Loop-видео hero (опц.) | `public/assets/video/hero-loop.mp4` | `ForgeAmbientBackdrop` |
| Постер hero | `public/assets/images/hero-poster.png` | Лендинг (слой под canvas) |
| Текстура карточек | `public/assets/images/card-ambient.png` | `PageListHero` |
| Canvas-анимация | `ForgeAmbientCanvas.tsx` | Частицы + orbs без видеофайла |
| Иллюстрации | `public/assets/images/` | секции лендинга |
| 3D модели .glb | `public/assets/models/` | Three.js сцены |
| Procedural 3D | — | `LandingHeroScene`, `GeneratorScene`, `PageDecorScene` |

`ForgeAmbientBackdrop` — canvas + poster + CSS mesh; видео подключается опционально; при `prefers-reduced-motion` только градиент.

## Зоны практики

| Зона | Маршрут | Цвет | Класс |
|------|---------|------|-------|
| Лаборатория | `/lab` | голубой `#38bdf8` | `forge-zone--lab` |
| Хаос / инциденты | `/chaos` | красный `#f87171` | `forge-zone--chaos` |
| Кибербезопасность | `/blue-team` | зелёный `#34d399` | `forge-zone--security` |

Карточки сценариев: `ScenarioCard` + `forge-scenario-card--*`. CTA в зоне: `forge-btn-zone`.

## Generator API (Генератор + Инциденты)

Оба раздела ходят в **основной API** `/api/generator/*` с **JWT**.

| Раздел | Маршрут | Эндпоинт | validate |
|--------|---------|----------|----------|
| Генератор сценариев | `/scenario-generator` | `POST /generator/create` | `true` (200 / 422) |
| Инциденты | `/incidents` | `POST /generator/create` | `false` (быстро) |

Общий: `GET /generator/primitives`

## Motion

- Библиотека: `framer-motion` / `motion/react`
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)`
- Stagger entrance на карточках: 60–80ms
- `prefers-reduced-motion` — отключать WebGL, marquee, typing

## Breakpoints

375 · 768 · 1024 · 1440 — тестировать все экраны.

## Структура кода

См. [ARCHITECTURE.md](./ARCHITECTURE.md) — куда класть страницы, компоненты, API, хуки.

## Чеклист перед merge UI

- [ ] Цвета только через `var(--*)`
- [ ] Hover/focus на кликабельном, `cursor-pointer`
- [ ] Стрелки через `ForgeIcons`, не emoji
- [ ] Тема без поломок (любая из `THEME_META`)
- [ ] Reduced motion respected
