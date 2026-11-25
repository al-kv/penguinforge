# TODO — Linux Mastery

Актуально на: 2026-09-17 (после security-аудита)

## 🔴 Сделать сразу после запуска MVP

- [ ] **Alertmanager + Telegram** — сейчас алертов нет; о падении узнаем от студентов
- [ ] **Snapshot диска** в Yandex Console — обновить после последних правок
- [ ] **Grafana-дашборд** — метрики app, db, redis, песочницы (Prometheus скрейпит, дашборда нет)
- [ ] **CI/CD auto-deploy** — сейчас ручной `make deploy`; k3s тянет локальные образы, а не из GHCR
- [ ] **Preemptible VM → обычная** — Yandex может выключить в любой момент

## 🟠 Через 1-2 недели

- [ ] `backup-db` CronJob: сейчас переустанавливает awscli каждые 30 мин (~500 МБ/сутки трафика). Собрать образ с awscli или сменить образ на `amazon/aws-cli`
- [ ] Пагинация в `/api/commands` и `/api/commands/all` (сейчас отдаёт все команды)
- [ ] Русские сообщения об ошибках во всех API (сейчас только auth)
- [ ] Rate-limit на `/api/commands/all` (сейчас только JWT-защита)
- [ ] Проверить и убрать N+1 в leaderboard, dashboard
- [ ] Заменить `privileged: True` в CKA/systemd песочницах на capabilities + отдельный узел

## 🟡 Технический долг

- [ ] Удалить дубликаты примитивов: `dns_broken`/`dns-broken`, `interface_down`/`interface-down`, `docker-compose-broken`/`docker_compose_broken`
- [ ] Моки сервисов, которых нет в sandbox: alertmanager, grafana, gitlab-runner
- [ ] ~15-20 check.sh с простой проверкой `[ -f file ]` (Фаза 2 закрыла 19, осталось ещё)
- [ ] Слабо тривиальные: files_touch_create и подобные (можно встроить как подшаг)
- [ ] ~260 МБ бинарников в git — перевести на git-lfs
- [ ] Warnings SQLAlchemy: `datetime.utcnow()` — НЕ ТРОГАТЬ (см. HANDOFF объяснение)

## ⚪ Известные ограничения

- **Сервер 2 vCPU / 4 GB** — не выдержит >20 одновременных студентов
- **Single-node k3s** — нет HA; падение узла = downtime
- **Postgres без репликации** — S3-бэкапы раз в сутки, до 24 часов данных в зоне риска
- **datetime.utcnow()** — все DateTime-колонки naive UTC; замена сломает сравнения. Мигрировать на TIMESTAMPTZ — отдельная большая задача
- **CI деплоит только в GHCR** — образы не тянутся в кластер автоматически

## ✅ Закрытые задачи (краткая справка)

См. `docs/HANDOFF.md` — полная история.

- 2026-09-17: Security-аудит — закрыто 18 уязвимостей (см. HANDOFF, раздел «Security audit»)
- 2026-09-17: Restore-drill S3 — подтверждено восстановление 12 users
- 2026-09-17: CSP-заголовки через ConfigMap `custom-headers`
- 2026-09-17: 6 regression-тестов на P0/P1 фиксы
- 2026-09-13: Квота 30→50 pods; все CronJob с `concurrencyPolicy: Forbid`
- 2026-09-12: Flask 2→3; 33 замены `Query.get()` → `db.session.get()`
- 2026-09-11: D4 — SA split; S3 backups; sandbox-controller
