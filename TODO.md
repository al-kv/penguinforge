# TODO

Открытые задачи. Сделанное не ведём — история в git.

## Безопасность / инфраструктура
- [ ] Обновить системные пакеты (ядро, systemd) — снапшот сделан
- [ ] Docker/containerd 2.4 — проверить совместимость с Sysbox
- [ ] Включить disk-monitor (сейчас suspended) + алерты в Telegram
- [ ] Snapshot диска по расписанию

## Надёжность
- [ ] CI/CD auto-deploy вместо ручного `make deploy`
- [ ] Preemptible VM → обычная
- [ ] Grafana-дашборд (app, db, redis, песочницы)

## Код
- [ ] Пагинация `/api/commands` и `/api/commands/all`
- [ ] Rate-limit на `/api/commands/all`
- [ ] `backup-db`: собрать образ с awscli, не ставить каждый раз
- [ ] `privileged: True` в CKA/systemd → capabilities
- [ ] ~260 МБ бинарников → git-lfs
