#!/usr/bin/env python3
"""
E2E Bot — синтетический студент для проверки backend Linux Mastery.

Некоторые сценарии требуют capabilities (CAP_SYS_ADMIN/CAP_NET_ADMIN),
которые НЕ даются sandbox-поду — это осознанное ограничение безопасности.
"""
import argparse
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path

import requests

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:5000")
NAMESPACE_NORMAL = "sandboxes"
NAMESPACE_PRIVILEGED = "sandboxes-privileged"
CREATE_TIMEOUT = 300
EXEC_TIMEOUT = 600
PAUSE_BETWEEN = 40

SKIP_SCENARIOS = {
}

G = "\033[1;32m"
R = "\033[1;31m"
Y = "\033[1;33m"
B = "\033[1;34m"
N = "\033[0m"


def log(msg, kind="info"):
    prefix = {
        "ok":    f"{G}✅{N}",
        "fail":  f"{R}❌{N}",
        "warn":  f"{Y}⚠️{N}",
        "info":  f"{B}▶{N}",
        "step":  f"{B}▸{N}",
        "skip":  f"{Y}⊘{N}",
    }.get(kind, "•")
    print(f"{prefix} {msg}", flush=True)


# ─── API HELPERS ───────────────────────────────────────────────────
def api(method, path, token=None, json_body=None, timeout=30):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        r = requests.request(method, BASE_URL + path, headers=headers,
                             json=json_body, timeout=timeout)
        return r
    except requests.exceptions.Timeout:
        log(f"API TIMEOUT {method} {path} (>{timeout}s)", "fail")
        return None
    except requests.exceptions.RequestException as e:
        log(f"API ERROR {method} {path}: {type(e).__name__}: {e}", "fail")
        return None


def register_bot():
    email = f"e2e_{uuid.uuid4().hex[:8]}@e2e.local"
    username = f"bot_{uuid.uuid4().hex[:8]}"
    password = "BotPass1234"

    r = api("POST", "/api/auth/register", json_body={
        "email": email, "username": username, "password": password
    })
    if r is None:
        log("register: TIMEOUT/ERROR", "fail")
        return None
    if r.status_code != 201:
        log(f"register HTTP {r.status_code}: {r.text[:200]}", "fail")
        return None
    data = r.json()
    log(f"registered: {username} ({email})", "ok")
    return {
        "email": email,
        "username": username,
        "password": password,
        "token": data["access_token"],
        "refresh_token": data["refresh_token"],
        "user_id": data["user"]["id"],
    }


def refresh_access_token(student):
    rt = student.get("refresh_token")
    if not rt:
        return False
    r = api("POST", "/api/auth/refresh", token=rt, timeout=15)
    if r is None or r.status_code != 200:
        return False
    data = r.json()
    student["token"] = data["access_token"]
    if "refresh_token" in data:
        student["refresh_token"] = data["refresh_token"]
    return True


def get_xp(student):
    r = api("GET", "/api/auth/me", token=student["token"])
    if r is None or r.status_code != 200:
        return None
    return r.json().get("xp", 0)


# ─── KUBECTL HELPERS ───────────────────────────────────────────────
def find_pod_for_session(session_id):
    for ns in (NAMESPACE_NORMAL, NAMESPACE_PRIVILEGED):
        try:
            out = subprocess.run(
                ["kubectl", "-n", ns, "get", "pods",
                 "-l", f"session={session_id}",
                 "-o", "jsonpath={.items[0].metadata.name}"],
                capture_output=True, text=True, timeout=15
            )
            name = out.stdout.strip()
            if name:
                return ns, name
        except Exception:
            pass
    return None, None


def wait_pod_running(ns, pod, timeout=240):
    start = time.time()
    while time.time() - start < timeout:
        try:
            out = subprocess.run(
                ["kubectl", "-n", ns, "get", "pod", pod,
                 "-o", "jsonpath={.status.phase}"],
                capture_output=True, text=True, timeout=10
            )
            phase = out.stdout.strip()
            if phase == "Running":
                return True
            if phase in ("Failed", "Succeeded"):
                return False
        except Exception:
            pass
        time.sleep(3)
    return False


def wait_docker_ready(ns, pod, timeout=180):
    """Ждать готовности docker daemon + pre-baked alpine:3.18.
    Только для docker-подов (namespace=sandboxes-privileged).
    """
    start = time.time()
    while time.time() - start < timeout:
        try:
            r1 = subprocess.run(
                ["kubectl", "-n", ns, "exec", pod, "--",
                 "sudo", "docker", "info"],
                capture_output=True, text=True, timeout=15
            )
            if r1.returncode == 0:
                r2 = subprocess.run(
                    ["kubectl", "-n", ns, "exec", pod, "--",
                     "sudo", "docker", "image", "inspect", "alpine:3.18"],
                    capture_output=True, text=True, timeout=15
                )
                if r2.returncode == 0:
                    return True
        except Exception:
            pass
        time.sleep(3)
    return False


def exec_script_in_pod(ns, pod, script_path, timeout=EXEC_TIMEOUT):
    with open(script_path) as f:
        content = f.read()
    try:
        result = subprocess.run(
            ["kubectl", "-n", ns, "exec", "-i", pod, "--",
             "bash", "-c",
             "cat > /tmp/e2e_solve.sh && chmod +x /tmp/e2e_solve.sh && "
             "bash /tmp/e2e_solve.sh 2>&1; echo E2E_RC:$?"],
            input=content, capture_output=True, text=True, timeout=timeout
        )
        output = result.stdout + result.stderr
        rc = 0
        for line in output.splitlines():
            if line.startswith("E2E_RC:"):
                try:
                    rc = int(line.split(":", 1)[1])
                except Exception:
                    pass
        return rc, output
    except subprocess.TimeoutExpired:
        return -1, f"TIMEOUT after {timeout}s"
    except Exception as e:
        return -1, f"EXEC ERROR: {e}"


# ─── SCENARIO HELPERS ──────────────────────────────────────────────
ROOT = Path(__file__).resolve().parent.parent.parent
SCENARIOS_DIR = ROOT / "backend" / "scenarios"


def find_scenarios(level=None, type_filter=None, names=None, limit=None):
    found = []
    for sc_type in ("lab", "chaos"):
        if type_filter and sc_type != type_filter:
            continue
        for sc_level in ("junior", "middle", "senior"):
            if level and sc_level != level:
                continue
            level_dir = SCENARIOS_DIR / sc_type / sc_level
            if not level_dir.exists():
                continue
            for d in sorted(level_dir.iterdir()):
                if not d.is_dir():
                    continue
                if names and d.name not in names:
                    continue
                if not (d / "check.sh").exists():
                    continue
                script = d / ("solve.sh" if sc_type == "lab" else "fix.sh")
                if not script.exists():
                    continue
                id_file = d / "id"
                scenario_id = None
                if id_file.exists():
                    scenario_id = id_file.read_text().strip()
                if not scenario_id:
                    scenario_id = d.name
                # Читаем sandbox_type из metadata
                sandbox_type = None
                meta_file = d / "metadata.yaml"
                if meta_file.exists():
                    try:
                        import yaml as _yaml
                        meta = _yaml.safe_load(meta_file.read_text()) or {}
                        sandbox_type = meta.get("sandbox_type")
                    except Exception:
                        pass
                found.append({
                    "type": sc_type,
                    "level": sc_level,
                    "name": d.name,
                    "id": scenario_id,
                    "dir": d,
                    "script": script,
                    "sandbox_type": sandbox_type,
                })
    if limit:
        found = found[:limit]
    return found


# ─── MAIN TEST FLOW ────────────────────────────────────────────────
def test_scenario(student, scenario):
    name = scenario["name"]
    sc_type = scenario["type"]
    scenario_id = scenario["id"]

    if name in SKIP_SCENARIOS:
        return "skip"

    refresh_access_token(student)
    xp_before = get_xp(student) or 0

    r = api("POST", "/api/sandbox/create", token=student["token"],
            json_body={"type": sc_type, "scenario": scenario_id},
            timeout=CREATE_TIMEOUT)
    if r is None:
        log("  create: TIMEOUT/ERROR", "fail")
        return False
    if r.status_code == 401:
        refresh_access_token(student)
        r = api("POST", "/api/sandbox/create", token=student["token"],
                json_body={"type": sc_type, "scenario": scenario_id},
                timeout=CREATE_TIMEOUT)
        if r is None or r.status_code not in (200, 201):
            log(f"  create retry HTTP {r.status_code if r else '?'}", "fail")
            return False
    elif r.status_code not in (200, 201):
        log(f"  create HTTP {r.status_code}: {r.text[:300]}", "fail")
        return False

    try:
        data = r.json()
    except Exception as e:
        log(f"  create bad JSON: {e}", "fail")
        return False
    session_id = data.get("session_id")
    if not session_id:
        log(f"  no session_id: {data}", "fail")
        return False
    log(f"  sandbox: {session_id}", "info")

    try:
        time.sleep(3)
        ns, pod = find_pod_for_session(session_id)
        if not pod:
            log(f"  pod not found", "fail")
            return False
        if not wait_pod_running(ns, pod, timeout=240):
            log(f"  pod {pod} not Running", "fail")
            return False

        # Backend УЖЕ ждёт готовности docker (маркер .docker-ready) ДО выполнения
        # break.sh/setup.sh. Сценарии типа docker_daemon_down намеренно ломают
        # docker daemon — наш wait_docker_ready сломал бы такой сценарий.
        # Поэтому здесь только небольшая пауза.
        stype = scenario.get("sandbox_type")
        if stype == "docker":
            time.sleep(3)
        else:
            # CKA/k8s требуют долгого старта k3s в поде — ждём 5 минут
            time.sleep(5)
            if stype == "k8s":
                # 1. Ждём пока k3s внутри пода станет ready (до 5 минут)
                for i in range(60):
                    out = subprocess.run(
                        ["kubectl", "-n", ns, "exec", pod, "--",
                         "bash", "-c", "test -f /home/sandbox/.kube/config && k3s kubectl --kubeconfig=/home/sandbox/.kube/config get --raw /readyz 2>/dev/null"],
                        capture_output=True, text=True, timeout=20
                    )
                    if out.returncode == 0 and "ok" in out.stdout:
                        break
                    time.sleep(5)

                # 2. ВАЖНО: backend выполняет setup.sh В ФОНЕ после того,
                # как k3s стал ready. Бот не знает когда setup закончится.
                # Простой признак: /tmp/setup.sh существует И backend успел
                # его выполнить (папка /home/sandbox/.kube/config не пустая
                # + kubectl работает). Даём 60 сек на всё.
                time.sleep(60)
        rc, output = exec_script_in_pod(ns, pod, scenario["script"])
        if rc != 0:
            tail = "\n".join(output.splitlines()[-5:])
            log(f"  solve exit={rc}; tail:\n{tail}", "warn")

        r = api("POST", f"/api/sandbox/check/{session_id}",
                token=student["token"], timeout=120)
        if r is None:
            log("  check: TIMEOUT/ERROR", "fail")
            return False
        if r.status_code == 401:
            refresh_access_token(student)
            r = api("POST", f"/api/sandbox/check/{session_id}",
                    token=student["token"], timeout=120)
            if r is None or r.status_code != 200:
                log(f"  check retry HTTP {r.status_code if r else '?'}", "fail")
                return False
        elif r.status_code != 200:
            log(f"  check HTTP {r.status_code}", "fail")
            return False
        result = r.json()
        if not result.get("success"):
            out = (result.get("output") or "")[:300]
            log(f"  check FAILED: {out}", "fail")
            return False

        time.sleep(1)
        xp_after = get_xp(student) or 0
        gained = xp_after - xp_before
        if gained <= 0:
            log(f"  XP not awarded", "warn")
            return True
        log(f"  OK (+{gained} XP)", "ok")
        return True

    finally:
        api("DELETE", f"/api/sandbox/destroy/{session_id}",
            token=student["token"], timeout=30)


# ─── ENTRY POINT ───────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="E2E Bot для Linux Mastery")
    parser.add_argument("--scenario")
    parser.add_argument("--level", choices=["junior", "middle", "senior"])
    parser.add_argument("--type", choices=["lab", "chaos"])
    parser.add_argument("--all-junior", action="store_true")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    names = [args.scenario] if args.scenario else None
    level = args.level
    if args.all_junior:
        level = "junior"

    if names or level or args.type or args.all:
        scenarios = find_scenarios(level=level, type_filter=args.type,
                                    names=names, limit=args.limit)
    else:
        print("Укажи --scenario, --level, --type, --all-junior или --all")
        sys.exit(1)

    if not scenarios:
        log("Сценарии не найдены", "fail")
        sys.exit(1)

    log(f"Сценариев к проверке: {len(scenarios)}", "info")
    for s in scenarios[:5]:
        print(f"    {s['type']}/{s['level']}/{s['name']}")
    if len(scenarios) > 5:
        print(f"    ... и ещё {len(scenarios) - 5}")

    if args.dry_run:
        return

    r = api("GET", "/api/health")
    if r is None or r.status_code not in (200, 503):
        log(f"API недоступен: {BASE_URL}", "fail")
        sys.exit(1)
    log(f"API доступен: {BASE_URL}", "ok")

    student = register_bot()
    if not student:
        sys.exit(1)
    log(f"/me xp={get_xp(student)}", "ok")

    print()
    passed, failed, skipped = [], [], []
    start = time.time()

    for i, s in enumerate(scenarios, 1):
        print(f"\n{B}[{i}/{len(scenarios)}]{N} "
              f"▸ [{s['type']}/{s['level']}] {s['name']}")
        try:
            result = test_scenario(student, s)
        except Exception as e:
            log(f"  unexpected error: {type(e).__name__}: {e}", "fail")
            result = False
        key = f"{s['type']}/{s['level']}/{s['name']}"
        if result == "skip":
            log(f"  SKIP (требует CAP_SYS_ADMIN/CAP_NET_ADMIN)", "skip")
            skipped.append(key)
        elif result:
            passed.append(key)
        else:
            failed.append(key)
        time.sleep(PAUSE_BETWEEN)

    elapsed = int(time.time() - start)
    print()
    print("=" * 60)
    print(f"{B}E2E BOT REPORT{N}")
    print("=" * 60)
    print(f"Всего:   {len(scenarios)}")
    print(f"{G}Прошло:  {len(passed)}{N}")
    if skipped:
        print(f"{Y}Skip:    {len(skipped)} (capabilities недоступны в sandbox){N}")
    if failed:
        print(f"{R}Упало:   {len(failed)}{N}")
        print()
        print(f"{R}Failures:{N}")
        for k in failed:
            print(f"  - {k}")
    else:
        print(f"{G}Упало:   0{N}")
    print(f"Время:   {elapsed}s")
    print("=" * 60)
    if skipped:
        print()
        print(f"{Y}Skipped (not failures):{N}")
        for k in skipped:
            print(f"  ⊘ {k}")

    sys.exit(0 if not failed else 2)


if __name__ == "__main__":
    main()
