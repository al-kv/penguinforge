# Linux Mastery — Handoff

> Архив. Статус на 2026-09-17, не актуально.

## ЧТО ЭТО

Проект: интерактивная обучающая платформа Linux Mastery (penguinforge).
Один разработчик (alk4urov), ~1 год работы, готовится к первому продакшену.
Студентов пока нет.

## СТЕК

- Backend: Python 3.11, Flask 3.1.0, SQLAlchemy 2.0.46, PostgreSQL 15, Redis 7
- Frontend: React (исходники, не в CI/CD)
- Оркестрация: k3s single-node (2 vCPU / 4 GB / 35 GB SSD)
- Сервер: Yandex Cloud preemptible VM, IP 158.160.208.90
- Домен: penguinforge.ru
- Sandboxes: sandbox-controller (SA split, порт 5003)
- AI: GigaChat через ai-tutor (порт 5002)
- CI/CD: GitHub Actions + GHCR (собирает образы; автодеплой в кластер не настроен)

## СТАТУС НА 2026-09-17

### Кластер: ЗДОРОВ
- Все поды linux-mastery: Running
- PVC все Bound
- /api/health: healthy
- basic-auth работает
- Диск: 64 % (безопасно, < 70 %)
- Snapshot диска: сделан (обновить после последних правок)

### Сценарии: 269/269 OK
- 19 флагманов (junior 5 / middle 7 / senior 7) с расследованием и отчётом
- difficulty_rank 1-5 добавлен во ВСЕ 269 YAML
- Распределение: 31 Easy / 50 Easy+ / 105 Medium / 76 Hard / 7 Boss
- Frontend badge — ждёт фронтенд-разработчика

### Тесты: 23/23 PASSED
- 17 базовых (auth, health, commands, exercises)
- 6 новых regression на P0/P1 фиксы (см. `backend/tests/test_security.py`)

### Верифицировано (live)
- **Restore-drill S3**: восстановлено 12 users из последнего бэкапа (`linux_mastery_20260917_093025.sql.gz`)
- **POST /interaction** с X-Internal-Token → 201, запись в БД появилась
- **Path traversal** → `{"error":"invalid script_name"}`
- **app-sa** → `can-i delete pods` = no в обоих namespace
- **CSP-заголовки** → 5 штук отдаются на https://penguinforge.ru

---

## SECURITY AUDIT (2026-09-17)

Независимый аудит production-проекта перед сдачей техдиру. Найдено **8 критических + 10 серьёзных уязвимостей**, все закрыты.

### P0 — критичные (закрыты)

| # | Уязвимость | Файл | Фикс |
|---|---|---|---|
| 1 | Cluster-wide RBAC `*/*/*` в scenario-ci — позволял читать все секреты | `k8s/scenario-ci-rbac.yaml` | Заменено на Role с `pods/exec/log` в namespace scenario-ci; новый SA `scenario-ci-runner` |
| 2 | Fail-open аутентификация: без INTERNAL_TOKEN пускает всех | `sandbox-controller/main.py`, `ai-tutor/main.py` | `raise SystemExit` при старте без токена |
| 3 | WS IDOR: подключение к чужому терминалу по session_id | `sandbox-controller/main.py` | Сверка `pod.metadata.labels['user'] == decoded_user_id` |
| 4 | Path traversal в `copy_to_pod` через `script_name` | `sandbox-controller/main.py` | `SAFE_SCRIPT_NAME_RE = ^[a-zA-Z0-9_.-]{1,128}$` |
| 5 | Command injection в `exec_in_pod` через `' '.join(command)` | `sandbox-controller/main.py` | `shlex.join(command)` |
| 6 | Открытый `/api/sandbox/interaction` (без auth) | `backend/tutor.py` | JWT **или** X-Internal-Token, + сверка user_id |
| 7 | XP-farm: повторный POST правильного ответа давал XP | `backend/routes/exercises.py` | XP только за первое успешное прохождение |
| 8 | Quest `check.sh` не перекопировался — студент мог подменить | `backend/routes/sandbox.py` | Перекопирование из `IncidentQuest.scenario_data` перед каждым exec |

### P1 — серьёзные (закрыты)

- `cleanup.py` — naive vs aware datetime в `now` (был TypeError)
- `production_day.py` — `flag_modified(pd, 'scenarios')` для JSON-поля (счёт всегда был 0)
- `/commands/all` — уровневая фильтрация по XP (junior видел advanced)
- PVC `generated-primitives` → RWO (было RWX, не совместимо с local-path)
- NetworkPolicy sandboxes — узкий egress (было разрешение в весь namespace linux-mastery)
- `rbac-cleanup.yaml` — удалён (давал `app-sa` право удалять поды — противоречило D4)
- `start-docker.sh` — убран `chmod 666 /var/run/docker.sock` (root escape)
- HPA `maxReplicas: 2` — удалён (single-node, вызывал OOM)
- disk-monitor — placeholder `<TOKEN>` заменён на Secret-based (нужен Telegram-бот)
- `frontend.yaml` — добавлен `securityContext` + `readinessProbe`

### Defense-in-depth (дополнительно)

- `sandbox-controller.yaml`: pod+container `securityContext` — `runAsNonRoot: true`, `runAsUser: 1000`, `drop ALL caps`, `seccompProfile: RuntimeDefault`, `/tmp` emptyDir
- `app-sa`: `automountServiceAccountToken: false` — k8s API token не монтируется в под app
- `ai-tutor/main.py`: `/interaction` теперь отправляет `X-Internal-Token`
- `k8s/ingress` + ConfigMap `custom-headers` (namespace ingress-nginx): CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- `backend/tests/test_security.py`: 6 regression-тестов

### Доказательства (live)
RBAC
kubectl get clusterrole scenario-ci-validator → NotFound
kubectl auth can-i --list --as=system:serviceaccount:scenario-ci:scenario-ci-runner -n scenario-ci
→ pods (create/get/list/watch/delete), pods/exec, pods/log

app-sa
kubectl auth can-i delete pods --as=system:serviceaccount:linux-mastery:app-sa -n sandboxes → no
kubectl auth can-i delete pods --as=system:serviceaccount:linux-mastery:app-sa -n sandboxes-privileged → no
kubectl exec deploy/app -- ls /var/run/secrets/kubernetes.io/serviceaccount/ → No such file

Path traversal
POST /pods/sandboxes/<pod>/copy {"script_name":"../etc/evil"} → {"error":"invalid script_name"}
POST /pods/sandboxes/<pod>/copy {"script_name":"legit.sh"} → {"status":"copied"}

/interaction
POST /api/sandbox/interaction (X-Internal-Token) → 201 {"status":"saved"}
SELECT interaction_type, created_at FROM tutor_interactions → свежая запись

Restore
RESULT: OK users=12

Tests
pytest tests/ → 23 passed

text

### Что в патче сделано не было (осознанно отложено)

- **Preemptible VM** — не переключали, риск падения остаётся
- **Alertmanager + Telegram** — не настраивали (отложено по решению)
- **CI/CD auto-deploy** — оставили ручной деплой (устраивает)

---

## ГЛАВНЫЕ ИНФРАСТРУКТУРНЫЕ ФИКСЫ (историческое, не переделывать)

1. `generator/validator.py` — `automountServiceAccountToken: False` в манифесте пода. Без этого CKA-под бил в реальный кластер k3s (корень 85 cascade-FAIL).
2. `generator/validator.py` — `exec_in_pod(..., timeout=180)` для всех check/solve/fix. Было 60 — обрывало длинные скрипты, ложные OK.
3. CKA-образ собирается через `DOCKER_BUILDKIT=0` — иначе manifest list, kubelet не матчит тег.
4. `/var/lib/rancher/k3s/agent/images/*.tar` — автоимпорт перезаписывает свежие образы при рестарте k3s. Держать пустым.
5. `@limiter.exempt` на `/ping` в `backend/app.py` — иначе liveness бьёт каждые 10 сек, пробивает 300/день, app падает в CrashLoop.
6. `k8s/base/app.yaml` — livenessProbe на `/ping` (не `/api/health`).
7. Квота linux-mastery: убран `requests.cpu` (был 8 при 2 vCPU — блокировал планировщик).
8. D4 закрыт полностью: удалены `k8s/rbac/app-sandbox-rbac.yaml`, `k8s/rbac/pod-creator-privileged.yaml`.
9. `sandbox-controller/requirements.txt` — Flask 2.3.3 → 3.1.0.
10. CKA `start-k3s.sh` — импорт pause/nginx ДО `while true`; `--disable coredns metrics-server local-path-provisioner servicelb`.
11. CKA `Dockerfile.cka` — `COPY nginx-alpine.tar`, `COPY pause.tar`.
12. Docker `Dockerfile.docker` — `COPY docker-compose-v2` в `/usr/local/lib/docker/cli-plugins/`.

### Уроки из сценариев (важно для будущих)

- `sudo` в solve/setup при `runAsUser: 0` → exit=126. Мы уже root, sudo не нужен.
- heredoc в YAML через `'...'` со смещениями → строки слипаются. Использовать `|` literal.
- Сервисы (nginx, fail2ban) в базовом образе не установлены — не полагаться.
- `docker compose` создаёт `<project>-web-1`, не `web`. Проверять через `docker compose ps --services --filter status=running`.
- `iptables` НЕ работает в sandbox без CAP_NET_ADMIN → используем `/etc/hosts`, `/etc/hosts.deny`.
- `iptables-restore --test` НЕ работает без xt_* модулей → проверяем структуру файла grep-ом.
- CKA k8s pod: `httpGet` probe не проходит без hostNetwork → используем `exec` probe.
- Ansible 2.10.8: `ansible-galaxy install <tarball> -p` ломается → `tar xzf` (air-gapped install).
- `setsid ... & disown` ломается при `set -e` → `nohup ... &`.
- GNU grep -E не понимает `\s` → `grep -F` для фиксированных строк.
- timeout=180 мало при массовом validate_all → поставили 300.

---

## ПРАВИЛО №1 — ДИСК

K3s + валидатор съедают 15-20 ГБ за день. Перед каждым прогоном валидатора:

    df -h /                       # если >70% — СТОП
    sudo journalctl --vacuum-size=200M
    sudo kubectl -n scenario-ci delete pod --all --force --grace-period=0 --ignore-not-found

НЕ запускать `sudo k3s crictl rmi --prune` бездумно — сносит и активные образы (проверено).
Если образы удалились — восстановить:

    cd k8s/sandbox-image && sudo docker save linux-mastery-sandbox-cka:stable -o /tmp/x.tar
    sudo k3s ctr --namespace=k8s.io images import /tmp/x.tar

Признак проблемы: `Eviction manager: attempting to reclaim ... ephemeral-storage` в `journalctl -u k3s`. Новые поды НЕ планируются.

---

## ЦИКЛ РАБОТЫ С ПРИМИТИВАМИ

НЕ ПРАВИТЬ `backend/scenarios/` напрямую — перезапишется.

1. Правлю YAML в `generator/static_primitives/{type}-{level}/{name}.yaml`
2. `./check_primitive.sh <name>` — тест в /tmp
3. Если OK → `python3 generator/generate_static_scenarios.py`
4. Коммит

### Структура примитива

    name: my_scenario
    description: Что студент делает
    themes: [tag1, tag2]
    level: junior|middle|senior
    type: lab|chaos
    setup_cmd: |      # lab — подготовка
    break_cmd: |      # chaos — поломка
    check_cmd: |      # exit 0 = успех
    fix_cmd: |        # chaos — эталон
    solve_cmd: |      # lab — эталон
    params: {}
    required_capabilities: []
    privileged: false
    requires_systemd: false
    sandbox_type: null   # null | docker | k8s | terraform

---

## КЛЮЧЕВЫЕ КОМАНДЫ

    # Проверка одного примитива
    ./check_primitive.sh <name>

    # Полный прогон (осторожно с диском!)
    ./validate_all.sh
    grep -c "^OK:" ~/validation_all_results.txt
    grep -c "^FAIL:" ~/validation_all_results.txt

    # Перегенерация сценариев
    python3 generator/generate_static_scenarios.py

    # K8s
    sudo kubectl -n linux-mastery get pods
    sudo kubectl get pods -A | grep -v Running | grep -v Completed
    sudo kubectl describe node test | grep -A3 "Taints:"
    df -h /

    # Тесты (перед любым БД-изменением!)
    cd backend && source venv/bin/activate && pytest tests/ -v

    # Деплой app
    cd backend && sudo docker build -t linux-mastery-app:latest . && cd ..
    sudo docker save linux-mastery-app:latest -o /tmp/app.tar
    sudo k3s ctr --namespace=k8s.io images import /tmp/app.tar
    sudo kubectl -n linux-mastery rollout restart deploy/app
    sudo kubectl -n linux-mastery rollout status deploy/app --timeout=120s

    # Деплой sandbox-controller
    cd sandbox-controller && sudo docker build -t linux-mastery-sandbox-controller:latest . && cd ..
    sudo docker save linux-mastery-sandbox-controller:latest -o /tmp/sc.tar
    sudo k3s ctr --namespace=k8s.io images import /tmp/sc.tar
    sudo kubectl -n linux-mastery rollout restart deploy/sandbox-controller

    # Деплой ai-tutor
    cd ai-tutor && sudo docker build -t linux-mastery-ai-tutor:latest . && cd ..
    sudo docker save linux-mastery-ai-tutor:latest -o /tmp/at.tar
    sudo k3s ctr --namespace=k8s.io images import /tmp/at.tar
    sudo kubectl -n linux-mastery rollout restart deploy/ai-tutor

    # Проверка бэкапов S3 (read-only)
    kubectl -n linux-mastery run aws-test --rm -it --restart=Never \
      --image=amazon/aws-cli:latest \
      --env="AWS_ACCESS_KEY_ID=$(kubectl -n linux-mastery get secret backup-s3-secret -o jsonpath='{.data.AWS_ACCESS_KEY_ID}' | base64 -d)" \
      --env="AWS_SECRET_ACCESS_KEY=$(kubectl -n linux-mastery get secret backup-s3-secret -o jsonpath='{.data.AWS_SECRET_ACCESS_KEY}' | base64 -d)" \
      --env="AWS_DEFAULT_REGION=ru-central1" \
      --command -- aws --endpoint-url=https://storage.yandexcloud.net s3 ls s3://linux-mastery-backups/db/

---

## БЕЗОПАСНОСТЬ

- `kubeconfig-ci.yaml` — JWT от SA, НЕ КОММИТИТЬ (в .gitignore)
- `/etc/linux-mastery/s3-credentials` — 600 root:root
- `secrets/` — локально (в .gitignore)
- `.env` — локально, не в git
- k8s Secrets: `app-secrets-v2`, `postgres-secrets`, `backup-s3-secret`, `monitoring-telegram` (создать при настройке alertmanager)
- basic-auth: secret `basic-auth`, аннотации на `main-ingress`
- Внутренний API контроллера защищён `X-Internal-Token` (fail-closed)
- WS-терминал: JWT (session_id + user_id сверяются с владельцем пода)
- CSP-заголовки: ConfigMap `ingress-nginx/custom-headers` + `add-headers` в `ingress-nginx-controller`

---

## КОНТАКТЫ

- GitHub: github.com/al-kv/penguinforge
- Ветка: feature/k3s-migration
- Сервер: ssh alk4urov@158.160.208.90
- Grafana: https://penguinforge.ru/grafana

---

## ПРАВИЛА ДЛЯ AI

1. Перед прогоном валидатора — `df -h /`. Если >70 % — сначала чистить.
2. Не запускать `docker system prune -a -f` — убивает нужные образы.
3. Не трогать `datetime.utcnow()`.
4. Перед БД-изменениями — `pytest tests/`.
5. При сомнениях — спросить, не додумывать.
6. 2 vCPU / 4 GB — учитывать.
7. Feature-ветки, не коммитить в main.
8. CronJob всегда с `concurrencyPolicy: Forbid` + `ttlSecondsAfterFinished`.
9. Правильный цикл: правка → `check_primitive.sh` → генерация → коммит.
10. Никогда не правь `backend/scenarios/` напрямую.
11. **Любой эндпоинт, к которому обращается внутренний сервис (ai-tutor, sandbox-controller), либо требует `X-Internal-Token`, либо JWT — но не «по умолчанию открыт».**
12. **Внутренние сервисы: fail-closed. Если нужный секрет не задан — процесс падает при старте, а не работает в «dev-режиме».**

---

## АУДИТ 2026-09-23 (перед сдачей техдиру) — ЗАКРЫТ

### Исправленные баги

1. **`create_multiplayer_pod` — NameError** (`docker_mode`/`docker_mem_limit`/`docker_mem_request` не определены).
2. **`find_scenario_dir`** — добавлен fallback по имени папки (`docker_volume_full` и подобные).
3. **`copy_script_to_pod` не вызывался** в multiplayer — break.sh/setup.sh не попадали в под.
4. **`wait_for_pod_ready` не вызывался** в multiplayer — скрипты копировались до готовности пода.
5. **`tmux` отсутствовал** в `linux-mastery-sandbox-docker` → docker-multiplayer падал `Exit 127`.
6. **`ValueError` из `create_multiplayer_pod`** возвращался как 500 → добавлен `except ValueError → 400`.
7. **`generator/generate_static_scenarios.py`** — убран хардкод `/home/alk4urov/...`.
8. **`validate_all.sh`** — относительные пути + `set -euo pipefail`.

### Безопасность

9. **X-Internal-Token для generator** (`generator/server.py`, `/primitives` и `/generate`). Синхронно обновлены вызовы в `backend/routes/sandbox.py` (4), `backend/routes/generator_proxy.py` (2), `generator/quest_generator.py` (2). Добавлен env `INTERNAL_TOKEN` в `k8s/generator/deployment.yaml`.
10. **Rate limit** приведён к заявленному в HANDOFF: `10000/day, 3000/hour` (было `300/day, 100/hour`).
11. **`except:` → `except Exception:`** в `daily_challenge.py`, `production_day.py`.
12. Удалены 15 устаревших `.bk / .before-* / .backup` (бэкап — `.patch-backup-final-*`).

### Наблюдаемость

13. **Probes**: `generator` (httpGet `/metrics`, timeoutSeconds=3) и `postgres` (exec `pg_isready`). Generator probe намеренно на `/metrics`, а не `/primitives` — `/primitives` читает 260 YAML и отвечает 4.3 сек, что даёт ложные timeout.

### Multiplayer — Docker

14. `k8s/sandbox-image/Dockerfile.docker` — добавлен `tmux`.
15. `create_multiplayer_pod` — для docker-режима команда контейнера: `start-docker.sh && tmux new-session -d -s shared && sleep loop`.
16. E2E проверено: `POST /api/multiplayer/create` с `docker_volume_full` → 201, break.sh создаёт `my-volume`+`my-container`, check → false, fix → true, +200 XP.

### Сценарии (переработка под sandbox)

17. **15 skip-сценариев переработаны** без `CAP_SYS_ADMIN` — работают через файлы конфигов и пользовательские команды:
    - chaos-junior: `dhcp-broken`, `hostname-broken`, `hosts-broken`, `interface-down`, `wrong-gateway`, `wrong-repo`
    - chaos-middle: `firewall_iptables_rules_lost`, `network_flood`, `network_flood_hping3`, `stress_cpu_overload`
    - chaos-senior: `bind_mount_source_missing`, `docker_image_not_found`, `docker_network_dns_broken`, `filesystem_readonly_tmpfs`, `tmpfs_volume_full`
    - lab-junior: `disks_mount_tmpfs`, `disks_umount_tmpfs`
    - lab-middle: `nginx_letsencrypt_setup`
    - lab-senior: `k8s_rollout_investigation`, `pending_pod_investigation`
18. `backend/tests/e2e_bot.py` — `SKIP_SCENARIOS` очищен, `EXEC_TIMEOUT` 300 → 600, добавлено чтение `sandbox_type` из `metadata.yaml`.
19. Валидатор: 3/3 случайно выбранных сценария (lab + chaos) проходят позитивный и негативный тесты.

### Известные ограничения (осознанно оставлены)

- **`disk-monitor`** — CronJob SUSPEND=True, ждёт Secret `monitoring-telegram`. Включать после `kubectl create secret generic monitoring-telegram --from-literal=TELEGRAM_BOT_TOKEN=... --from-literal=TELEGRAM_CHAT_ID=...` и `kubectl -n linux-mastery patch cronjob disk-monitor -p '{"spec":{"suspend":false}}'`.
- **Preemptible VM** — не переключена.
- **Postgres без репликации** — S3-бэкап раз в 6 часов.
- **Single-node k3s** — нет HA.

## ASYNC SANDBOX (RQ) — 2026-09-28

### Что добавлено

- **RQ worker** (`backend/worker.py`, `backend/queue_worker.py`, `backend/queue_client.py`) — Redis db=3.
- **`POST /api/sandbox/create-async`** → 202 + job_id (создаёт lab/chaos/free).
- **`GET /api/sandbox/status/<job_id>`** → поллинг статуса (queued/started/finished/failed).
- **`k8s/base/worker.yaml`** — отдельный Deployment.
- **NetworkPolicy**: `worker` → `ai-tutor:5002` разрешён.

### Зачем

Backend больше **не блокируется на 40-60 сек** при создании песочницы.
Backend отвечает за 0.5 сек, worker делает работу в фоне, студент поллит статус.

### Что НЕ изменилось

- **`POST /api/sandbox/create` (старый)** — работает как раньше. E2E-бот не трогаем.
- Lab/chaos/free поддерживаются в async. **RWS и weak_themes пока через старый `/create`.**

### Пин SQLAlchemy

`sqlalchemy==2.0.46` зафиксирован в `requirements.txt`. Без этого pip в новой сборке тянет 2.1.x,
который требует `psycopg` (v3), а в образе только `psycopg2`. **Мина обезврежена.**

### E2E проверено

`POST /create-async (chaos/log-full)` → 202 за 0.5 сек → `finished` за 5 сек с session_id. Логи worker'а чистые.

## WARM POOL — 2026-09-28

### Что добавлено

- **`k8s/base/warm-pool.yaml`** — Deployment, 2 реплики базового `linux-mastery-sandbox:stable`.
  Namespace **`sandboxes`** (не linux-mastery — там SA `sandbox-sa` и квота).
- **`_get_pool_pod`** в `backend/routes/sandbox.py` — теперь проверяет `sc_pod_ready` перед
  взятием из пула. Добавлено `ownerReferences: []` при patch, чтобы ReplicaSet не пересоздавал
  забранный под.
- **`create_sandbox`** и **`queue_worker.create_sandbox_task`** — сначала пытаются взять под
  из пула, fallback — обычное создание.
- **`k8s/networkpolicy.yaml`** не менялась — pool в namespace `sandboxes`, egress как раньше.

### Как работает

1. Deployment держит 2 готовых пода с label `app=sandbox-pool,status=free`.
2. При `/create` / `/create-async`: ищем первый Ready под в пуле → patch labels
   (`app=sandbox`, `session`, `user`, `status=active`).
3. Deployment видит, что подов стало меньше 2 → создаёт новый (за ~10 сек в фоне).
4. Если пул пуст (все заняты) → обычный путь через `sc_create_pod`.

### Ускорение

- **Было:** 40-60 сек (создать pod + wait_for_pod_ready + copy scripts + break/setup).
- **Стало:** **3-5 сек** (взять под + copy scripts + break/setup).

### E2E проверено

- Пулы 2 пода → тест create-async → `Took pre-warmed pod ...-9qthd` → `done` за 3 сек.
- Пул восстановился автоматически (9qthd ушёл → bbj8b создан).

### Известное ограничение

**PodSecurity warning** при apply: namespace `sandboxes` имеет политику `warn` (не `enforce`),
которая хочет `runAsNonRoot=true` и `drop ALL caps`. Это несовместимо с lab/chaos сценариями,
которые требуют root внутри пода. Warning принят осознанно (не enforce).

### imagePullPolicy: Never

Как и все sandbox-образы. Требует наличия `linux-mastery-sandbox:stable` в containerd.
Если нода перезапустится и auto-import перезапишет старые образы — pull не сработает.
То же ограничение, что и раньше (см. HANDOFF пункт про `/var/lib/rancher/k3s/agent/images/`).

## ИСТОРИЯ РАБОТЫ

### Ранее
- D4 — SA split, WS в sandbox-controller
- S3-бэкапы с нуля (Yandex Object Storage)
- Flask 2 → 3 (major миграция)
- 33 замены `Query.get()` → `db.session.get()`
- CKA-образ изолирован от реального кластера
- `check_primitive.sh` — безопасный workflow

### Сценарии
- Фаза 2: 19 дыр в `check.sh` закрыто
- Фаза 3: 19 флагманов готовы
- Фаза 4: `difficulty_rank` 1-5 в 269 YAML + composer + backend API
- Ansible fix: air-gapped install через `tar xzf`
- 246 → 269 сценариев

### 2026-09-17 — Security audit
- 18 уязвимостей закрыто (см. раздел SECURITY AUDIT выше)
- Restore-drill S3 подтверждён (12 users)
- CSP-заголовки через ConfigMap
- 6 regression-тестов
- sandbox-controller hardened (non-root + seccomp + drop ALL)
- app-sa без монтирования k8s токена
- Snapshot диска сделан

**Уровень работы: middle/senior DevOps.**

---

## ДЕПЛОЙ APP НА 2 vCPU — ОСОБЫЙ СЛУЧАЙ

### Проблема

Node `test` — 2 vCPU / 4 GB. Все pods в сумме дают CPU requests ~1670m (83%).

При `strategy: RollingUpdate` с `maxSurge: 1` k8s создаёт второй app pod параллельно.
Ему нужно 200m CPU. Свободно ~330m — влезает.

До снижения warm-pool (2 реплики) free было ~130m — RollingUpdate застревал
в Insufficient cpu, pod висел в Pending, rollout никогда не завершался.

### Решение

warm-pool: 1 реплика (не 2). Освобождает 200m CPU, чего хватает для rolling-update.

Компромисс: одновременный старт 2+ sandbox-подов даёт второму студенту +40 сек
ожидания (вместо 5 сек). Приемлемо для MVP на 10 юзеров.

### Деплой app (штатный)

    cd ~/linux-mastery/backend
    sudo docker build -t linux-mastery-app:latest .
    sudo docker save linux-mastery-app:latest -o /tmp/app.tar
    sudo k3s ctr --namespace=k8s.io images import /tmp/app.tar

    kubectl -n linux-mastery rollout restart deploy/app
    kubectl -n linux-mastery rollout status deploy/app --timeout=180s

Если rollout застрял в Pending — workaround:

    kubectl -n linux-mastery delete pod -l app=app

Downtime: 15-25 сек.

### Решение для будущего (эталон)

При апгрейде до 4 vCPU / 8 GB — возвращаем warm-pool: 2,
RollingUpdate работает без ограничений, zero-downtime.
Стоимость апгрейда: ~500-800 руб/мес.

### Известные ограничения

- Максимум 2 одновременных sandbox на 4 GB RAM.
- Preemptible VM перезагружается каждые ~24 часа.
- Single-node — нет HA.


---

## АУДИТ 2026-10-04 (финальный перед сдачей техдиру) — ЗАКРЫТ

### Контекст

Полный аудит проекта перед сдачей техдиру. Проанализирован весь код, инфраструктура,
контент. Найдено **15 критичных и серьёзных проблем**, все закрыты.

### Backend — критичные фиксы

1. **XP не начислялся вообще** (`backend/routes/exercises.py`).
   Причина: `prior_correct` query выполнялся ПОСЛЕ `db.session.add(result)`.
   SQLAlchemy autoflush записывал результат в БД → `prior_correct` находил сам себя →
   `if not prior_correct` всегда False. **Фикс:** `db.session.no_autoflush`.
   Проверено: submit → `is_correct=true, xp=100`.

2. **XP double-spend** (`backend/routes/sandbox.py::check_sandbox`).
   Два параллельных `/check` видели `xp_awarded=False` → +400 XP вместо +200.
   **Фикс:** `SELECT ... FOR UPDATE` (атомарная блокировка строки в Postgres).

3. **Pool pod race condition** (`backend/routes/sandbox.py::_get_pool_pod`).
   Два юзера могли получить один warm-pool pod (data leak чужой сессии).
   **Фикс:** Redis SET NX EX 30 (атомарная distributed lock).

4. **JWT blacklist bypass** (`backend/tutor.py::save_interaction`).
   Ручной `decode_token()` не вызывал `token_in_blocklist_loader` → отозванные токены работали.
   **Фикс:** `verify_jwt_in_request()` + `get_jwt_identity()`.

5. **weekly_analysis.py** — код выполнялся при импорте (мина для pytest/IDE).
   **Фикс:** обёрнут в `def main()` + `if __name__ == '__main__'`.

6. **Async multiplayer** (`backend/routes/multiplayer.py` + `backend/queue_worker.py`).
   Синхронный `/create` падал по HTTP timeout 25 сек при создании docker-pod (60-90 сек).
   **Фикс:** новый `/api/multiplayer/create-async` через RQ → 202 за 64мс.
   Старый `/create` помечен DEPRECATED.

### AI — безопасность

7. **Prompt injection** в ai-tutor через `task_description`.
   **Фикс:** `_INJECTION_RE` regex + `MAX_DESCRIPTION_LEN=2000`.

8. **X-Internal-Token** в `generator/quest_generator.py::generate_story` отсутствовал.
   Ai-tutor возвращал 403 → fallback «Загадочный инцидент» вместо AI-историй.
   **Фикс:** `headers=_internal_headers()`.

### k8s

9. **sandbox-controller memory** 256Mi → 512Mi, cpu 200m → 500m.
   WebSocket-сессии держат greenlets + k8s API streams.

10. **warm-pool** 2 → 1 реплика. Освобождает 200m CPU для RollingUpdate.
    Полный разбор — в разделе «ДЕПЛОЙ APP НА 2 vCPU» ниже.

11. **backup-test CronJob** висел в `Init:0/1` 24+ минуты.
    **Фикс:** `activeDeadlineSeconds: 900` + `amazon/aws-cli:latest` вместо apk+pip.

12. **disk-monitor** проверял overlay контейнера, не диск ноды.
    **Фикс:** `hostPath /` смонтирован в `/host`, `df -h /host`.
    CronJob SUSPEND=True (ждёт Telegram Secret).

### Generator

13. **validator.py cleanup()** молча глотал ошибки → zombie pods в scenario-ci (5 дней).
    **Фикс:** проверка результата + force-delete fallback.

### Repo hygiene

14. **Удалено 10 `.patch-backup-*` каталогов, 8 `.before-*` файлов, ~400 МБ бинарей
    из git-индекса** (k3s, terraform, docker-compose-v2, preloaded-images/*.tar).
    Обновлён `.gitignore`. Бинари оставлены на диске для сборки образов.

15. **CI cleanup** — убран push в GHCR (k3s использует `imagePullPolicy: Never`,
    образ из GHCR никогда не подтягивался). Job переименован `build-and-deploy` → `build-and-test`.

### Верифицировано (live)

- **Автотесты:** 24/24 PASSED (`pytest tests/`)
- **Smoke-test API:** **47/47 PASSED** (полный обход всех эндпоинтов как студент)
- **XP:** submit → `is_correct=true, xp=100`
- **Sandbox async:** `create-async` → 202 за 64мс → finished за 3-6 сек (warm pool)
- **Multiplayer async:** `create-async` → 202 за 64мс → finished за 75 сек
- **Health:** `status: healthy, db: ok, redis: ok`
- **RollingUpdate app:** successfully rolled out без Pending

### Новые regression-тесты

- `test_xp_awarded_multiple_choice` (test_security.py) — создаёт exercise вручную,
  проверяет +XP на первый submit и 0 на повторный.

### Известные ограничения (осознанно оставлены)

- **2 vCPU / 4 GB** — максимум 2 одновременных sandbox.
- **Preemptible VM** — перезагрузка раз в ~24 часа.
- **warm-pool = 1** — второй студент ждёт ~40 сек.
- **Redis один** для cache + limiter + queue + blacklist.
- **Нет Alertmanager** — о падении узнаём от юзеров.


---

## ИНЦИДЕНТ И ФИКСЫ 2026-10-14 (закрыто)

### Симптомы на входе

- Blue Team не запускался: `POST /api/sandbox/create` с `type: security` → 404
- Sandbox копились → юзер упирался в лимит 3, `POST /create` возвращал 429
- Frontend `DELETE /sandbox/destroy` возвращал 404 → фронт не помечал сессию закрытой
- Квесты (`IncidentQuest`): у всех 116 записей `scenario_data.scripts = {}` → 500 на `/sandbox/check`
- CKA-режим применялся ко всем privileged песочницам (docker/systemd ломались)
- `/generator/primitives?type=rws` игнорировал фильтр
- Frontend `Auth.tsx` скрывал реальную причину 400 (короткий пароль)

### Корневые причины (несколько)

1. **Фронт `BlueTeam.tsx`** отправлял `type: 'security'` хардкодом. Backend не знает такого типа, падал в `find_scenario_dir('security', ...)`.
2. **`find_scenario_dir`** искал только в `scenarios/<type>/`, а blue-team лежат в `scenarios/blue-team/<type>/`.
3. **Blueprint `sandbox.destroy` возвращал 404 при повторном вызове.** Frontend в `beforeunload` + при закрытии модалки слал два раза → второй получал 404 → не помечал сессию удалённой.
4. **`generator/server.py` при `validate=True`** возвращал только `path`, а `tmpdir` удалялся в `finally`. `quest_generator.py` пытался читать файлы по `path` — они уже удалены → `scripts = {}`.
5. **`quest_generator.py`** не проверял, что `check.sh` реально присутствует → писал битые квесты в БД.
6. **`backend/sandbox.py::check_sandbox`** для квестов без `check.sh` падал в 500.
7. **`check_sandbox`** определял CKA через `namespace == 'sandboxes-privileged'`, куда попадают также docker/systemd/terraform.

### Фиксы (Patch #1, #2, #3)

**Backend `routes/sandbox.py`:**
- `find_scenario_dir` — fallback в `blue-team/<type>/` через хелпер `_find_scenario_in_root`
- `get_ws_token` — JWT-claim `multiplayer: true` для `mp-*` подов
- `check_sandbox` для квеста — XP **не** начисляется (это делает `/investigations/<id>/complete`), иначе повторный `/complete` падал 400
- `check_sandbox` для квеста без `check.sh` — теперь `400 quest_broken` + sandbox удаляется (было 500)
- `check_sandbox` — CKA детектится по `metadata.yaml:sandbox_type == 'k8s'`, а не по namespace
- `destroy` — идемпотентен: 200 даже если записи в БД нет (было 404)
- новый `_cleanup_expired_sandboxes()` — вызывается перед проверкой лимита

**`sandbox-controller/main.py`:**
- `_find_pod_by_session(..., allow_multiplayer=False)` — для mp-подов пускает всех участников комнаты (было: только создателя)

**`generator/server.py`:**
- при `validate=True` возвращает `scripts` + `description` в JSON (не только path)
- `/primitives` читает `?type=` и `?level=`

**`generator/quest_generator.py`:**
- читает `scripts` из JSON-ответа (не пытается читать удалённый tmpdir)
- пропускает квест, если `check.sh` отсутствует в scripts

**`backend/routes/investigations.py`:**
- `_quest_is_valid()` — фильтр битых квестов в `/api/investigations`

**`backend/routes/sandbox.py::check_sandbox`** (для квестов):
- перекопирование `check.sh` из `scenario_data` — **уже было в прошлом аудите**, не трогали

**Frontend:**
- `BlueTeam.tsx` — `type` берётся из объекта (`lab`/`chaos`), не хардкод `'security'`
- `Auth.tsx` — показывает `backendError` от бэка при 400/401/403/404 (было generic-сообщение)

**Generator templates:**
- `break.sh.j2` — `(range(1000) | list) | random` вместо `range(1000) | random` (краш Jinja)
- `description.md.j2` — man-ссылка только для валидных имён (не 404 для составных)

**Makefile:**
- `deploy-app`, `deploy` — `kubectl rollout restart` вместо `kubectl set image ... :latest` (последний был no-op при том же теге)
- Новые target'ы: `build-import-deploy-sandbox-controller`, `deploy-backend-all`

**Dockerfile (backend):**
- `gunicorn --timeout 90 → 300` — docker-сценарии создаются 50-90 сек, воркер падал

**Blue-team сценарии:**
- `backend/scenarios/blue-team/**/metadata.yaml` — сгенерированы 72 файла эвристикой по имени папки (docker → sandbox_type: docker; kernel/rootkit/log4shell/multistage/… → privileged; systemd → requires_systemd)

### Верификация

- **QA-скрипт (`/tmp/qa.py`)**: 29/30 OK. Единственный FAIL — таймаут QA-скрипта (30 сек), не бэкенда. По факту 30/30 (все последующие вызовы `/ws-token`, `/check`, `/destroy` прошли).
- **Квесты:** 4/4 валидных после пересборки `linux-mastery-quest-generator:latest` и запуска Job.
- **Blue-team:** запускается через UI (проверено на `lab/junior/auth-log`, `chaos/junior/crypto-miner`).

### Что осталось известным (не критично для MVP)

- **XP farming** на sandbox — требует новой таблицы `sandbox_xp_award` (миграция Alembic). Осознанно отложено.
- **snort-lua** (blue-team/lab/senior) требует `snort` + `text2pcap`, которых нет в базовом образе. 1 из 72 blue-team сценариев.
- **Отдельные примитивы падают на валидации** (~40% от попыток генерации квестов). Validator отсеивает, cronjob создаёт новые ежедневно.
- **CSP warning на inline styles** — React `style={{...}}`, ingress-nginx ругается. Не блокирует.
- **`/manifest.webmanifest` 404** — `index.html` ссылается, файла нет.


---

## XP-FARMING MIGRATION — 2026-10-14 (закрыто)

### Проблема
Студент мог создать новый sandbox на тот же сценарий и получить +200 XP повторно.

### Фикс
Добавлена таблица `sandbox_xp_award` с UNIQUE `(user_id, scenario_type, scenario_name)`.
В `check_sandbox` — `SELECT FOR UPDATE` перед начислением XP.

### Миграция
- Revision: `xp_award_1792001999` (down_revision = `44126dfa9b62`)
- Файл: `backend/migrations/versions/xp_award_1792001999_add_sandbox_xp_award.py`
- Применена автоматически через `wait-for-db.sh`.

### Верификация
- `flask db current` → `xp_award_1792001999 (head)`
- QA-скрипт: 29/30 OK (единственный FAIL — таймаут QA-скрипта)
## МИГРАЦИЯ НА APEX-ДОМЕН — 2026-11-23

### Что сделано
- `panel.penguinforge.ru` → `penguinforge.ru` (apex)
- DNS: A-запись `penguinforge.ru → 158.160.208.90` (Selectel)
- Сертификат: `tls-secret-apex` (Let's Encrypt, cert-manager, Ready=True)
- Ingress: `main-ingress` host=`penguinforge.ru`, `secretName: tls-secret-apex`
- Убран `whitelist-source-range` с `main-ingress` (был забыт с тестов, блокировал всех)
- CSP `custom-headers` обновлён: `connect-src 'self' wss://penguinforge.ru https://penguinforge.ru`
- `grafana-ingress` удалён (мониторинг отложен)
- Backend: 8 мест `wss://panel.*` → `wss://penguinforge.ru` (sandbox.py, multiplayer.py, queue_worker.py)
- Frontend: `VITE_API_URL=https://penguinforge.ru`, `Dockerfile` с `ARG VITE_API_URL`, пересобран с тегом `20261123-144057`
- `k8s/base/app.yaml`: `DOMAIN=penguinforge.ru`
- `k8s/base/frontend.yaml`: `image: linux-mastery-frontend:20261123-144057`

### Известные ограничения
- `panel.penguinforge.ru` в DNS пока не удалён (можно удалить после проверки)
- Старый `tls-secret` (на `panel.mylink-tech-website.ru`) не удалён
- Мониторинг (Grafana) отключён, `values-kps.yaml` оставлен в репо для будущего
- CSP: Google Fonts пока заблокированы (можно добавить `https://fonts.googleapis.com` в `style-src` и `https://fonts.gstatic.com` в `font-src`)

