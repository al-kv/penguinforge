# 🚀 PenguinForge — Linux Mastery Platform

PenguinForge — учебный тренажёр по Linux и DevOps с настоящим терминалом, реальными поломками и автопроверкой. Живая версия — [penguinforge.ru](https://penguinforge.ru).

Full-stack DevOps learning environment. Learn Linux through flashcards,
exercises, and real infrastructure scenarios.

![Интерфейс PenguinForge](docs/screenshots/main.png)
![Песочница с терминалом](docs/screenshots/sandbox.png)

**License:** AGPL-3.0 · **Stack:** Flask · React · Kubernetes · PostgreSQL · Redis

---

## 📖 What is this?

PenguinForge is a hands-on learning platform for Linux / DevOps engineers.
Students solve real scenarios in isolated sandboxes:

- **Lab** — build something from scratch (create a ClusterRole, write a playbook)
- **Chaos** — fix a broken system (container restart loop, missing vault password)
- **Blue-team** — investigate and respond to incidents
- **Findings** — an experimental feed of AI-generated drafts built from real
  incidents. Runnable drafts open in a sandbox; the rest are clearly marked.

Each scenario runs in an isolated sandbox with a real shell, real tools,
and an automated `check.sh` that validates the fix. Lightweight labs run as
Kubernetes pods; Docker and Kubernetes (CKA) labs run as Sysbox containers
(root inside the sandbox is **not** root on the host).

---

## 🎯 Content

This repository ships with **demo content only**:

- **106 junior scenarios** (lab + chaos + blue-team)
- **86 junior primitives** for the scenario generator

Full content (middle/senior scenarios, mocks, advanced primitives) runs
on the production instance at [penguinforge.ru](https://penguinforge.ru).

Want to add your own scenarios? See `backend/scenarios/` — each scenario is a
folder with `break.sh`, `check.sh`, `description.md`, `metadata.yaml`, `title`, `id`.

---

## 🔎 Findings (experimental)

A feed of scenario drafts generated from real incidents.

Pipeline:

1. `incident-collector` (weekly) pulls fresh reports: GitHub issues labelled
   `bug` from `ansible/ansible`, `hashicorp/terraform` and `kubernetes/kubernetes`;
   RSS postmortems from Cloudflare, GitLab and AWS; Stack Overflow questions
   tagged `linux`, `devops`, `kubernetes`. Records go to the `raw_incidents` table.
2. `auto-primitive-generator` (daily) asks the model whether an incident is
   educational for DevOps and, if yes, writes a YAML draft (`action_cmd` +
   `check_cmd`) into `generated_primitives`.
3. The `/findings` page lists the drafts. **Try** starts a sandbox and runs the
   draft's setup automatically, so the user lands in a broken system.

Each card shows a status:

| Badge | Meaning |
|-------|---------|
| **Verified** | The draft launches and its check works |
| **Needs work** | It launches, but the check passes even without a fix |
| **Soon** | It cannot run here — needs internet or a tool missing from the image. Button disabled, reason on hover |

Statuses come from `findings-smoke`, a nightly job that runs up to five drafts in
a real sandbox and stores results in `.checks.json` on the `generated-primitives`
volume.

Notes:

- Findings never enter the main catalog — that stays a set of hand-checked primitives.
- Drafts are raw AI output. Many need local assets (files instead of `wget`) or
  extra tools before they can run.
- Nothing appears until the collector and generator have run at least once.

Enable the pipeline (requires the same secrets as the app):

```bash
kubectl apply -f k8s/cronjobs/incident-collector.yaml
kubectl apply -f k8s/cronjobs/auto-primitive-generator.yaml
kubectl apply -f k8s/cronjobs/findings-smoke.yaml
```

---

## 🏗️ Architecture

```
[Ingress] → [Frontend (React)]
                │
                ▼
          [App API (Flask)]
                │
   ┌────────────┼──────────────┬────────────┬───────────┐
   ▼            ▼              ▼            ▼           ▼
[PostgreSQL]  [Redis]      [Worker]    [Generator]  [AI-Tutor]
                                            │
                                            ▼
                        [Sandbox pods / Sysbox containers]
```

**Components:**

| Service | Purpose |
|---------|---------|
| `frontend` | React SPA (Vite + TypeScript) |
| `app` | Flask REST API |
| `worker` | Background job processor (sandbox queue) |
| `sandbox-controller` | Manages sandbox pods via k8s API |
| `generator` | Composes scenarios from primitives |
| `ai-tutor` | AI assistant (GigaChat) |
| `postgres` | Database |
| `redis` | Cache + queue |

---

## ⚠️ Heavy labs are OFF by default

`k8s/base/app.yaml` ships with safe defaults:
`ALLOW_PRIVILEGED_SANDBOXES=0`, `USE_DOCKER_HEAVY=0`.

So Docker / Kubernetes (CKA) / systemd labs are **disabled** until you enable them.
Everything else (Linux, chaos, blue-team labs) works out of the box.

To enable heavy labs:

1. Install Sysbox on the node — see `docs/sysbox-setup.md`.
2. Set both flags to `1` in `k8s/base/app.yaml` (or use `k8s/base/app.prod.yaml` as a reference).
3. `kubectl apply -f k8s/base/app.yaml` and restart `app`.

---

## 🛡️ Sandbox isolation

| Lab type | Where it runs | Isolation |
|----------|---------------|-----------|
| Linux / chaos / blue-team | Kubernetes pod (`runc`) | NetworkPolicy, seccomp |
| Docker / Kubernetes (CKA) / systemd | Docker container with **Sysbox** runtime | Root inside a user namespace — root in the sandbox is **not** root on the host |

Heavy labs require the Sysbox runtime on the node and Docker socket access for the
`sandbox-controller` (see `k8s/base/sandbox-controller.yaml`). This is a deliberate
trade-off: the controller is an internal, trusted service.

### Environment flags

| Variable | Default (OSS) | Meaning |
|----------|---------------|---------|
| `REGISTRATION_MODE` | `invite_only` | `open` or `invite_only` |
| `ALLOW_PRIVILEGED_SANDBOXES` | `0` | Allow legacy privileged k8s sandboxes. Keep `0`. |
| `USE_DOCKER_HEAVY` | `0` | Run docker/k8s labs via Docker + Sysbox instead of privileged pods |
| `SANDBOX_RUNTIME` | `sysbox-runc` | Container runtime for heavy sandboxes |
| `SMOKE_MAX` | `5` | Max drafts checked per nightly findings smoke run |

To use heavy labs: install Sysbox on the node, register it in containerd, mount
`/var/run/docker.sock` into `sandbox-controller`, then set `USE_DOCKER_HEAVY=1`.

---

## ⚠️ Known limitations

- **No image registry.** Images are built on the same host and imported into k3s
  with `docker save` / `k3s ctr images import`, then pinned. This is a deliberate
  trade-off for a single-server deployment: no external registry and no push step,
  but old image versions accumulate.
- **Manual image cleanup.** `scripts/images-report.sh` is a read-only report that
  lists stale images and the images currently referenced by deployments. Removal is
  always manual and checked against that report.
- **Single node.** k3s runs on one 2 vCPU / 5 GiB preemptible VM. Heavy labs are
  serialized (one at a time) to keep the node responsive.
- **Manual deploy.** Two Makefile targets; rollback is `kubectl rollout undo`.
  CI runs on every push (flake8 + pytest, `tsc --noEmit` + Vite build), but
  deployment is intentionally not automated until there is a second server.

---

## 🚀 Quick Start (Kubernetes)

### Prerequisites

- Kubernetes cluster (k3s recommended)
- `kubectl` configured
- Docker (for building images)

### 1. Clone

```bash
git clone https://github.com/al-kv/penguinforge.git
cd penguinforge
```

### 2. Configure secrets

```bash
cp .env.example .env
# Edit .env: set DATABASE_URL, JWT_SECRET_KEY, INTERNAL_TOKEN, etc.
```

### 3. Create k8s secrets

```bash
kubectl create namespace linux-mastery
kubectl create secret generic app-secrets-v2 -n linux-mastery \
  --from-env-file=.env
```

### 4. Build and deploy

```bash
make build          # build app + sandbox images
make import         # import into k3s
make deploy         # rollout restart
```

### 5. Verify

```bash
kubectl get pods -n linux-mastery
curl -f http://localhost:5000/api/health
```

---

## 🛠️ Development

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
flask run --port 5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Tests

```bash
# Backend
pytest backend/tests/

# Frontend
cd frontend && npm test

# E2E
cd frontend && npx playwright test
```

---

## 📁 Project Structure

```
backend/
  ├── app.py                       # Flask app factory
  ├── models.py                    # SQLAlchemy models
  ├── routes/                      # API blueprints
  ├── auto_primitive_generator.py  # AI drafts from raw incidents
  ├── incident_collector.py        # GitHub / RSS / Stack Overflow collector
  ├── findings_smoke.py            # nightly draft smoke-test
  ├── scenarios/                   # Scenario content (junior only in this repo)
  │   ├── lab/
  │   ├── chaos/
  │   └── blue-team/
  └── tests/

frontend/
  ├── src/
  │   ├── components/
  │   ├── pages/
  │   ├── services/
  │   └── store/
  └── e2e/

generator/
  ├── server.py                    # Flask API for scenario generation
  ├── composer.py                  # Composes scenarios from primitives
  ├── primitives-public/           # Junior primitives (in this repo)
  └── static_primitives/           # Junior only in this repo

k8s/
  ├── base/                        # Core deployments
  ├── generator/                   # Generator deployment
  ├── ingress/                     # Ingress config
  ├── sandbox-image/               # Sandbox Dockerfiles
  └── cronjobs/                    # Findings pipeline (collector, generator, smoke)

sandbox-controller/                # Sandbox pod manager
ai-tutor/                          # AI assistant service
```

---

## 🔒 Security

- Sandboxes run as root **inside** an isolated user namespace (Sysbox); root in the sandbox is not root on the host
- Read-only root filesystem where possible
- NetworkPolicy: sandboxes isolated from backend
- RBAC: minimal permissions per service account
- Secrets via k8s Secrets (never in git)

---

## 🤝 Contributing

Contributions welcome:

- Documentation — improve guides and examples
- Bug fixes — open an issue first
- New scenarios — follow the format in `backend/scenarios/`
- Infrastructure — k8s manifests, Dockerfiles
- **Findings assets** — bundle local files into sandbox images so AI drafts stop
  depending on the network

Open an issue or PR on GitHub.

---

## 📄 License

This project is licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See LICENSE for the full text.

### Content

This repository contains demo content only (junior-level scenarios and primitives). Full content (middle/senior scenarios, mocks, advanced primitives) runs on the production instance at [penguinforge.ru](https://penguinforge.ru).

---

PenguinForge — Copyright © 2026 alk4urov (al-kv). Telegram: @alkaurov

