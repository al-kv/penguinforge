# backend/routes/sandbox.py

from gevent import monkey; monkey.patch_all()
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timedelta, date
import uuid
import time
import os
import re
import logging
import jwt as pyjwt
from pathlib import Path
from extensions import db, limiter
from models import (
    UserSandbox, User, update_path_progress, ProductionDay,
    MultiplayerRoom, MultiplayerParticipant, MultiplayerChat, IncidentQuest,
    SandboxXpAward,
)
import requests
import json
from sqlalchemy import func
from utils.logger import audit_logger

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")


def _cleanup_expired_sandboxes(user_id: str) -> int:
    """Удаляет просроченные песочницы ИЛИ те, чьи поды умерли в K8s."""
    try:
        now = datetime.utcnow()
        
        # 1. Ищем просроченные по времени
        expired = UserSandbox.query.filter(
            UserSandbox.user_id == user_id,
            UserSandbox.expires_at <= now,
        ).all()

        # 2. Ищем "живые" по времени, но проверяем, живы ли они в K8s
        active_ones = UserSandbox.query.filter(
            UserSandbox.user_id == user_id,
            UserSandbox.expires_at > now,
        ).all()

        # Импортируем requests локально, если его нет в шапке
        import requests 
        
        for s in active_ones:
            try:
                # Делаем быстрый пинг контроллера (таймаут 2 сек, а не 15)
                url = f"{SANDBOX_CONTROLLER_URL}/pods/{s.namespace}/{s.container_id}"
                r = requests.get(url, headers=_internal_headers(), timeout=2)
                
                if r.status_code == 404:
                    logger.warning("cleanup: pod %s/%s не найден в k8s, удаляем из БД", s.namespace, s.container_id)
                    expired.append(s)
            except Exception as e:
                # Если таймаут или ошибка сети — ПРОПУСКАЕМ (не удаляем!)
                logger.warning("cleanup: ping failed for pod %s: %s", s.container_id, e)

        if not expired:
            return 0

        # 3. Удаляем всё, что нашли (и старые, и мёртвые)
        for s in expired:
            try:
                sc_delete_pod(s.namespace, s.container_id)
            except Exception:
                pass
            db.session.delete(s)
            
        db.session.commit()
        logger.info("cleanup: removed %d dead/expired sandboxes for user=%s", len(expired), user_id)
        return len(expired)
    except Exception as e:
        db.session.rollback()
        logger.error("cleanup: failed for user=%s: %s", user_id, e)
        return 0

def _internal_headers():
    return {"X-Internal-Token": INTERNAL_TOKEN}


# =================== SANDBOX CONTROLLER CLIENT ===================
SANDBOX_CONTROLLER_URL = "http://sandbox-controller:5003"
USE_DOCKER_HEAVY = os.environ.get("USE_DOCKER_HEAVY", "0") == "1"

def _needs_net_admin(*texts):
    """True, если в скриптах сценария используется iptables — нужен CAP_NET_ADMIN."""
    for t in texts:
        try:
            if t and 'iptables' in str(t):
                return True
        except Exception:
            continue
    return False



def sc_create_pod(namespace, manifest):
    return requests.post(
        f"{SANDBOX_CONTROLLER_URL}/pods",
        json={"namespace": namespace, "manifest": manifest},
        headers=_internal_headers(),
        timeout=15
    )


def sc_delete_pod(namespace, pod_name):
    """Удаление песочницы. Docker-контейнер (Sysbox) может удаляться
    десятки секунд, поэтому таймаут 60 с и одна повторная попытка."""
    import time as _time
    last_exc = None
    for _attempt in range(2):
        try:
            return requests.delete(
                f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}",
                headers=_internal_headers(),
                timeout=60,
            )
        except Exception as _exc:
            last_exc = _exc
            _time.sleep(2)
    raise last_exc if last_exc else RuntimeError("delete pod failed")

def sc_get_pod(namespace, pod_name):
    return requests.get(
        f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}",
        headers=_internal_headers(),
        timeout=15
    )


def sc_list_pods(namespace, selector=""):
    return requests.get(
        f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}",
        params={"selector": selector},
        headers=_internal_headers(),
        timeout=15
    )


def sc_patch_pod(namespace, pod_name, body):
    return requests.patch(
        f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}",
        json=body,
        headers=_internal_headers(),
        timeout=15
    )


def sc_exec(namespace, pod_name, command, timeout=30):
    r = requests.post(
        f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}/exec",
        json={"command": command, "timeout": timeout},
        headers=_internal_headers(),
        timeout=timeout + 15
    )
    if r.status_code == 200:
        data = r.json()
        return data.get("exit_code", -1), data.get("output", "")
    return -1, r.text


def sc_copy(namespace, pod_name, script_name, content):
    r = requests.post(
        f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}/copy",
        json={"script_name": script_name, "content": content},
        headers=_internal_headers(),
        timeout=15
    )
    return r.status_code == 200


def sc_pod_ready(namespace, pod_name):
    try:
        r = requests.get(
            f"{SANDBOX_CONTROLLER_URL}/pods/{namespace}/{pod_name}/ready",
            headers=_internal_headers(),
            timeout=10
        )
        if r.status_code == 200:
            return r.json().get("ready", False)
    except Exception:
        pass
    return False


# =================== CONFIG ===================
DOCKER_CAPS = [
    "SYS_ADMIN", "NET_ADMIN", "SYS_PTRACE", "SYS_CHROOT",
    "DAC_OVERRIDE", "SETFCAP", "SETPCAP", "MKNOD",
    "AUDIT_WRITE", "CHOWN", "NET_RAW", "FOWNER",
    "FSETID", "KILL", "SETGID", "SETUID"
]

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s: %(message)s')
logger = logging.getLogger(__name__)

bp = Blueprint('sandbox', __name__, url_prefix='/api/sandbox')
BASE_DIR = Path(__file__).resolve().parent.parent
SCENARIOS_DIR = BASE_DIR / 'scenarios'
ID_RE = re.compile(r'^[0-9a-fA-F]{8,16}$')


# ================== Безопасность скриптов ==================
DANGEROUS_PATTERNS = [
    # Корень
    r"rm\s+-rf?\s+/\s*($|;|\||&|\*|>)",
    # Системные каталоги целиком
    r"rm\s+-rf?\s+/(etc|bin|sbin|usr|boot|dev|proc|sys|lib|root|srv)/?(\*)?\s*($|;|\||&|>)",
    # Менее критичные — только их корень
    r"rm\s+-rf?\s+/(var|opt|home|mnt|media|tmp)/?(\*)?\s*($|;|\||&|>)",
    # Критичные подкаталоги /var
    r"rm\s+-rf?\s+/var/(lib|log|spool)/?\*?\s*($|;|\||&|>)",
    # Pipe в shell
    r"\b(curl|wget)\b[^\n]*\|\s*(ba)?sh\b",
    # nsenter
    r"\bnsenter\b",
    # mount устройств
    r"\bmount\s+/dev/",
    # hostPath
    r"\bhostPath\b",
    # /host или /hostfs (но не /etc/hostname)
    r"(?<!\w)/(host|hostfs)(/|\s|$)",
]

def sc_docker_create(payload):
    return requests.post(
        f"{SANDBOX_CONTROLLER_URL}/docker/create",
        json=payload,
        headers=_internal_headers(),
        timeout=60
    )


def _wait_docker_ready(name, timeout=120):
    import time as _t
    deadline = _t.time() + timeout
    while _t.time() < deadline:
        rc, _out = sc_exec("docker", name, ["true"], timeout=10)
        if rc == 0:
            return True
        _t.sleep(2)
    return False


def validate_script_content(content: str):
    for pattern in DANGEROUS_PATTERNS:
        if re.search(pattern, content, re.IGNORECASE):
            return False, f"Blocked dangerous pattern: {pattern}"
    return True, "OK"


# ================== Утилиты ==================

def read_file(path):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return f.read().strip()
    except FileNotFoundError:
        logger.debug("Файл не найден: %s", path)
        return None
    except Exception as e:
        logger.error("Ошибка чтения файла %s: %s", path, e)
        return None


def read_difficulty_rank(scenario_dir):
    """Читает difficulty_rank из metadata.yaml. Возвращает int 1-5 (default 3)."""
    meta_path = scenario_dir / 'metadata.yaml'
    if not meta_path.exists():
        return 3
    try:
        import yaml
        with open(meta_path, 'r') as f:
            meta = yaml.safe_load(f) or {}
        rank = meta.get('difficulty_rank', 3)
        return int(rank) if 1 <= int(rank) <= 5 else 3
    except Exception:
        return 3


def list_scenarios(scenario_type):
    scenarios = []
    root_dir = SCENARIOS_DIR / scenario_type
    if not root_dir.exists():
        return []
    for dirpath, dirnames, filenames in os.walk(root_dir):
        if 'title' in filenames and 'description.md' in filenames:
            scenario_dir = Path(dirpath)
            id_file = scenario_dir / 'id'
            if id_file.exists():
                scenario_id = read_file(id_file)
                if not scenario_id:
                    rel_path = scenario_dir.relative_to(root_dir)
                    scenario_id = str(rel_path).replace('/', '_')
            else:
                rel_path = scenario_dir.relative_to(root_dir)
                scenario_id = str(rel_path).replace('/', '_')

            title = read_file(scenario_dir / 'title') or scenario_dir.name
            difficulty = read_file(scenario_dir / 'difficulty') or 'beginner'
            full_description = read_file(scenario_dir / 'description.md') or ''
            desc_preview = (full_description[:150] + '...') if len(full_description) > 150 else full_description
            scenarios.append({
                'id': scenario_id,
                'name': scenario_dir.name,
                'title': title,
                'difficulty': difficulty,
                'difficulty_rank': read_difficulty_rank(scenario_dir),
                'description_preview': desc_preview,
                'description': full_description,
                'type': scenario_type
            })
    return scenarios


def _find_scenario_in_root(root_dir, scenario_name):
    """Ищет сценарий внутри root_dir: по id-файлу, по имени папки, по пути с _."""
    if not root_dir.exists():
        return None
    root_dir = root_dir.resolve()
    target_id = scenario_name.strip().lower()

    # 1) по файлу id
    for dirpath, dirnames, filenames in os.walk(str(root_dir)):
        id_path = Path(dirpath) / 'id'
        if id_path.exists():
            stored = read_file(id_path)
            if stored and stored.strip().lower() == target_id:
                candidate = Path(dirpath).resolve()
                if str(candidate).startswith(str(root_dir)):
                    return candidate

    # 2) по имени папки
    for dirpath, dirnames, filenames in os.walk(str(root_dir)):
        if Path(dirpath).name.lower() == target_id:
            candidate = Path(dirpath).resolve()
            if str(candidate).startswith(str(root_dir)):
                return candidate

    # 3) по пути с подчёркиваниями
    scenario_path = scenario_name.replace('_', os.sep)
    full_path = (root_dir / scenario_path).resolve()
    if str(full_path).startswith(str(root_dir)) and full_path.exists():
        return full_path

    return None


def find_scenario_dir(scenario_type, scenario_name):
    """Находит директорию сценария.

    Порядок поиска:
      1) SCENARIOS_DIR/<type>/<...>
      2) SCENARIOS_DIR/blue-team/<type>/<...>   (blue-team живут отдельно)
    """
    if not scenario_name or '..' in scenario_name:
        return None

    # обычные lab/chaos
    result = _find_scenario_in_root(SCENARIOS_DIR / scenario_type, scenario_name)
    if result:
        return result

    # blue-team fallback (lab/chaos внутри blue-team)
    if scenario_type in ('lab', 'chaos'):
        result = _find_scenario_in_root(SCENARIOS_DIR / 'blue-team' / scenario_type, scenario_name)
        if result:
            return result

    return None


# ================== Обёртки над sandbox-controller ==================

def exec_in_pod(pod_name, namespace, command, timeout=30):
    """Выполнить команду в поде через sandbox-controller."""
    return sc_exec(namespace, pod_name, command, timeout)


def copy_script_to_pod(pod_name, namespace, script_name, script_content, cka_mode=False):
    valid, msg = validate_script_content(script_content)
    if not valid:
        logger.error("Blocked dangerous script: %s", msg)
        return False
    if cka_mode:
        # ВАЖНО: заменяем "kubectl" на "k3s kubectl" ТОЛЬКО если его там ещё нет.
        # Negative lookbehind (?<!k3s ) не даёт превратить "k3s kubectl" в "k3s k3s kubectl".
        script_content = re.sub(r'(?<!k3s )\bkubectl\b', 'k3s kubectl', script_content)
        if 'export KUBECONFIG=' not in script_content:
            script_content = 'export KUBECONFIG=/home/sandbox/.kube/config\n' + script_content
    return sc_copy(namespace, pod_name, script_name, script_content)


def wait_for_pod_ready(pod_name, namespace, timeout=120):
    if namespace == "docker":
        return _wait_docker_ready(pod_name, timeout=timeout)
    start = time.time()
    while time.time() - start < timeout:
        if sc_pod_ready(namespace, pod_name):
            return True
        time.sleep(2)
    return False


def wait_for_docker_daemon_ready(pod_name, namespace, timeout=180):
    """Ждёт готовности docker daemon И загрузки pre-baked образов.

    ВАЖНО: `docker info` отвечает через 15-20 сек, но образы
    ещё 10-15 сек грузятся (`docker load` × 7). Мы ждём файл-маркер
    /tmp/.docker-ready, который start-docker.sh создаёт В САМОМ КОНЦЕ.
    Иначе break.sh падает с 'No such image' или 'No such container'.
    """
    start = time.time()
    while time.time() - start < timeout:
        rc, _ = exec_in_pod(pod_name, namespace,
                            ["test", "-f", "/tmp/.docker-ready"], timeout=10)
        if rc == 0:
            logger.info(
                "Docker + pre-baked images ready in %s/%s после %.1f сек",
                namespace, pod_name, time.time() - start
            )
            return True
        time.sleep(2)
    logger.error(
        "Docker НЕ готов в %s/%s за %d сек",
        namespace, pod_name, timeout
    )
    return False


def wait_for_k3s_ready(pod_name, namespace, timeout=300):
    start = time.time()
    kubeconfig = "/home/sandbox/.kube/config"

    while time.time() - start < timeout:
        # Песочницу могли закрыть, пока k3s стартовал: под удалён —
        # ждать бессмысленно, выходим сразу (иначе поток висит 300 секунд).
        try:
            from queue_client import get_redis
            if get_redis().exists(f"wait_cancel:{pod_name}"):
                logger.info("K3s wait stop: песочница %s/%s закрыта", namespace, pod_name)
                return False
        except Exception:
            pass

        rc, _ = exec_in_pod(
            pod_name, namespace,
            ["k3s", "kubectl", f"--kubeconfig={kubeconfig}", "get", "--raw", "/readyz"],
            timeout=30
        )
        if rc == 0:
            break
        time.sleep(5)
    else:
        logger.error("K3s API не стал ready за %d секунд", timeout)
        return False

    # В CKA-образе k3s стартует с --disable coredns (см. start-k3s.sh).
    # Coredns НИКОГДА не появится — ждать его бессмысленно.
    # CKA-сценарии работают с подами через API, не через DNS.
    logger.info("API k3s готов — не ждём coredns (отключён в CKA-образе)")
    return True


def _get_pool_pod(session_id, user_id):
    """Забирает свободный под из пула через atomic SETNX lock в Redis.

    Защита от race condition: два параллельных /create не смогут взять
    один и тот же pod. Только первый процесс получит True от SET NX,
    остальные пойдут к следующему pod'у.
    """
    try:
        from queue_client import get_redis
        redis_conn = get_redis()
        
        r = sc_list_pods("sandboxes", "app=sandbox-pool,status=free")
        if r.status_code != 200:
            return None
        pods = r.json()
        if not pods:
            return None
        
        for pod_name in pods:
            # SET key value NX EX 30 — атомарная операция в Redis:
            #   NX = только если ключа нет
            #   EX = TTL 30 секунд (страховка от зависания)
            lock_key = f"pool_lock:{pod_name}"
            if not redis_conn.set(lock_key, "1", nx=True, ex=30):
                # Кто-то другой уже забрал этот pod → идём к следующему
                continue
            
            try:
                patch = {"metadata": {"labels": {
                    "app": "sandbox",
                    "session": session_id,
                    "user": user_id,
                    "status": "active"
                }, "ownerReferences": []}}
                r = sc_patch_pod("sandboxes", pod_name, patch)
                if r.status_code == 200:
                    logger.info("Claimed pool pod %s for session %s", pod_name, session_id)
                    return pod_name
                else:
                    logger.warning("Patch failed for %s: %s", pod_name, r.text)
            finally:
                # Снимаем lock явно — не ждём TTL
                redis_conn.delete(lock_key)
        
        return None
    except Exception as e:
        logger.error("_get_pool_pod error: %s", e, exc_info=True)
        return None

# ---------- Создание динамической песочницы (квесты) ----------
def _count_user_pods(user_id):
    """Сколько реальных подов у пользователя (по метке user) в sandboxes*."""
    total = 0
    for _ns in ("sandboxes", "sandboxes-privileged"):
        try:
            r = requests.get(
                f"{SANDBOX_CONTROLLER_URL}/pods/{_ns}",
                params={"selector": f"user={user_id}"},
                headers=_internal_headers(),
                timeout=3,
            )
            if r.status_code == 200:
                total += len(r.json())
        except Exception:
            continue
    return total


def _heavy_slot_acquire(user_id, ttl=180):
    """Занять слот тяжёлой песочницы. False — слот уже занят другим запуском."""
    try:
        from queue_client import get_redis
        return bool(get_redis().set(f"heavy_init:{user_id}", "1", nx=True, ex=ttl))
    except Exception:
        return True  # Redis недоступен — не блокируем работу


def _heavy_slot_release(user_id):
    try:
        from queue_client import get_redis
        get_redis().delete(f"heavy_init:{user_id}")
    except Exception:
        pass


def create_sandbox_dynamic(user_id, scenario_name, scenario_data, quest_id):
    """Создаёт песочницу для динамического сценария (квест) без файлов на диске."""
    scenario_type = scenario_data.get('type', 'chaos')
    sandbox_type = scenario_data.get('sandbox_type')
    cka = (sandbox_type == 'k8s')
    docker_mode = (sandbox_type == 'docker')
    systemd = scenario_data.get("requires_systemd", False)
    required_caps = scenario_data.get("required_capabilities", [])

    use_privileged_ns = cka or docker_mode or systemd or bool(required_caps)

    # Privileged разрешён только для сценариев ИЗ БД и только если оператор включил его.
    import os as _os
    if use_privileged_ns and (quest_id is None or _os.environ.get("ALLOW_PRIVILEGED_SANDBOXES", "0") != "1"):
        raise RuntimeError(
            "Привилегированные песочницы отключены: нужен сценарий из БД "
            "и ALLOW_PRIVILEGED_SANDBOXES=1"
        )

    session_id = str(uuid.uuid4())
    pod_name = f"sandbox-{session_id}"

    MAX_ACTIVE_SANDBOXES = 3
    active_count = UserSandbox.query.filter(
        UserSandbox.user_id == user_id,
        UserSandbox.expires_at > datetime.utcnow()
    ).count()
    pods_active = _count_user_pods(user_id)
    if active_count >= MAX_ACTIVE_SANDBOXES or pods_active >= MAX_ACTIVE_SANDBOXES:
        raise RuntimeError('Достигнут лимит активных песочниц')

    _net_admin_dyn = _needs_net_admin(*((scenario_data.get("scripts") or {}).values()))
    _priv_like = use_privileged_ns or _net_admin_dyn
    sandbox_namespace = "sandboxes-privileged" if _priv_like else "sandboxes"
    service_account_name = "privileged-sandbox-sa" if _priv_like else "sandbox-sa"
    if use_privileged_ns and USE_DOCKER_HEAVY:
        sandbox_namespace = "docker"

    image = "linux-mastery-sandbox:stable"
    pod_command = ["bash", "-c", "while true; do sleep 3600; done"]
    dns_config = {}

    if cka or systemd:
        sec_ctx = {"privileged": True, "runAsUser": 0}
    elif docker_mode:
        # docker load делает mount --make-rprivate / — kubelet блокирует
        # для непривилегированных подов. CAP_SYS_ADMIN недостаточно,
        # нужен privileged: true. Песочница изолирована в sandboxes-privileged.
        sec_ctx = {"privileged": True, "runAsUser": 0}
        pod_command = None
        # Docker vfs + load нескольких tar требует больше памяти
        docker_mem_limit = "2048Mi"
        docker_mem_request = "512Mi"
    else:
        sec_ctx = {"runAsUser": 0}
        if _net_admin_dyn:
            sec_ctx["capabilities"] = {"add": ["NET_ADMIN", "NET_RAW"]}

    if cka:
        image = "linux-mastery-sandbox-cka:stable"
        sec_ctx = {"privileged": True, "runAsUser": 0}
        pod_command = None
        dns_config = {"dnsPolicy": "Default"}
    elif docker_mode:
        image = "linux-mastery-sandbox-docker:stable"
    elif sandbox_type == 'terraform':
        image = "linux-mastery-sandbox-terraform:stable"

    if systemd:
        image = "linux-mastery-sandbox-systemd:stable"
        sec_ctx = {"privileged": True, "runAsUser": 0}
        pod_command = None
        cka = True

    pod_manifest = {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {
            "name": pod_name,
            "namespace": sandbox_namespace,
            "labels": {"app": "sandbox", "session": session_id, "user": user_id}
        },
        "spec": {
            "serviceAccountName": service_account_name,
            "automountServiceAccountToken": False,
            **dns_config,
            "containers": [{
                "name": "sandbox",
                "image": image,
                "imagePullPolicy": "Never",
                "command": pod_command,
                "resources": {
                    "limits": {"cpu": "400m", "memory": docker_mem_limit if docker_mode else "1024Mi"},
                    "requests": {"cpu": "100m", "memory": docker_mem_request if docker_mode else "256Mi"}
                },
                "securityContext": sec_ctx,
                "volumeMounts": [{
                    "name": "cgroup",
                    "mountPath": "/sys/fs/cgroup",
                    "readOnly": False
                }] if cka else []
            }],
            "volumes": [{
                "name": "cgroup",
                "hostPath": {"path": "/sys/fs/cgroup", "type": "Directory"}
            }] if cka else [],
            "restartPolicy": "Never"
        }
    }

    try:
        if sandbox_namespace == "docker":
            r = sc_docker_create({
                "image": image,
                "session_id": session_id,
                "user_id": user_id,
                "name": pod_name,
                "mem_limit_mb": 2048 if docker_mode else 1536,
                "cpu": 1.0,
            })
            if r.status_code != 201:
                raise RuntimeError(f"Failed to create docker sandbox: {r.text}")
        else:
            r = sc_create_pod(sandbox_namespace, pod_manifest)
            if r.status_code != 201:
                raise RuntimeError(f"Failed to create pod: {r.text}")
    except Exception as e:
        raise RuntimeError(f"Failed to create sandbox: {e}")

    if not wait_for_pod_ready(pod_name, sandbox_namespace):
        raise RuntimeError("Pod did not become ready")

    scripts = scenario_data.get('scripts', {})
    for script_name, content in scripts.items():
        if script_name == 'description.md':
            continue
        if not copy_script_to_pod(pod_name, sandbox_namespace, script_name, content):
            raise RuntimeError(f"Failed to copy {script_name}")

    wants_setup = scenario_type == 'lab' or bool(scenario_data.get('run_setup'))
    if wants_setup and 'setup.sh' in scripts:
        exec_in_pod(pod_name, sandbox_namespace, ['/tmp/setup.sh'], timeout=180)
    elif scenario_type in ('chaos', 'rws') and 'break.sh' in scripts:
        exec_in_pod(pod_name, sandbox_namespace, ['/tmp/break.sh'], timeout=180)

    expires_at = datetime.utcnow() + timedelta(minutes=60)
    sandbox = UserSandbox(
        user_id=user_id,
        container_id=pod_name,
        session_id=session_id,
        scenario_type=scenario_type,
        scenario_name=scenario_name,
        expires_at=expires_at,
        quest_id=quest_id,
        namespace=sandbox_namespace,
        xp_awarded=False
    )
    db.session.add(sandbox)
    db.session.commit()

    try:
        desc = scenario_data.get('scripts', {}).get('description.md', '') or \
               scenario_data.get('story', '') or f"Квест {quest_id}"
        requests.post(
            "http://ai-tutor:5002/init-task",
            json={
                "user_id": user_id,
                "sandbox_id": session_id,
                "task_description": desc
            },
            headers=_internal_headers(),
            timeout=3
        )
    except Exception as e:
        current_app.logger.warning(f"Failed to send quest description to ai-tutor: {e}")

    return {
        'status': 'success',
        'session_id': session_id,
        'ws_url': f'wss://penguinforge.ru/terminal/{session_id}',
        'expires_at': expires_at.isoformat()
    }


# ---------- Создание multiplayer-пода ----------
def create_multiplayer_pod(user_id, scenario_type, scenario_name=None, weak_themes=False):
    scripts = {}
    sandbox_type = None

    if weak_themes:
        from collections import Counter
        from models import ExerciseResult, Exercise, LinuxCommand
        errors = ExerciseResult.query.filter_by(user_id=user_id, is_correct=False)\
            .order_by(ExerciseResult.created_at.desc()).limit(50).all()
        categories = []
        for err in errors:
            exercise = db.session.get(Exercise, err.exercise_id)
            if exercise:
                cmd = db.session.get(LinuxCommand, exercise.command_id)
                if cmd:
                    categories.append(cmd.category)
        themes = [t[0] for t in Counter(categories).most_common(3)]
        if not themes:
            raise ValueError("Недостаточно данных для анализа слабых мест")
        try:
            resp = requests.post('http://generator:5001/generate', headers=_internal_headers(), json={
                'type': 'chaos',
                'themes': themes,
                'include_scripts': True
            }, timeout=5)
            resp.raise_for_status()
            gen_data = resp.json()
        except requests.RequestException as e:
            raise RuntimeError("Generator unavailable") from e
        scripts = gen_data.get('scripts', {})
        sandbox_type = gen_data.get('sandbox_type')
        scenario_name = f"weak-{uuid.uuid4()}"
    elif scenario_name:
        scenario_dir = find_scenario_dir(scenario_type, scenario_name)
        if not scenario_dir:
            raise ValueError(f"Scenario {scenario_name} not found")
        for script_name in ['setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'description.md']:
            script_path = scenario_dir / script_name
            if script_path.exists():
                with open(script_path, 'r') as f:
                    scripts[script_name] = f.read()
        folder_name = scenario_dir.name
        if folder_name.startswith(("k8s-", "kubernetes-", "k8s_", "kubernetes_")):
            sandbox_type = 'k8s'
        elif folder_name.startswith(("docker-", "docker_")):
            sandbox_type = 'docker'
        elif folder_name.startswith(("terraform-", "terraform_")):
            sandbox_type = 'terraform'
    # Определяем docker-режим (иначе NameError в resources ниже).
    docker_mode = (sandbox_type == 'docker')
    if docker_mode:
        docker_mem_limit = "2048Mi"
        docker_mem_request = "512Mi"
        image = "linux-mastery-sandbox-docker:stable"
        namespace = "sandboxes-privileged"
        service_account_name = "privileged-sandbox-sa"
        sec_ctx = {"privileged": True, "runAsUser": 0}
        if USE_DOCKER_HEAVY:
            namespace = "docker"
    else:
        docker_mem_limit = "1024Mi"
        docker_mem_request = "256Mi"
        image = "linux-mastery-sandbox:stable"
        namespace = "sandboxes"
        service_account_name = "sandbox-sa"
        sec_ctx = {"runAsUser": 1000}
        if scripts and isinstance(scripts, dict) and _needs_net_admin(*scripts.values()):
            sec_ctx["capabilities"] = {"add": ["NET_ADMIN", "NET_RAW"]}
            namespace = "sandboxes-privileged"
            service_account_name = "privileged-sandbox-sa"

    MAX_ACTIVE_SANDBOXES = 3
    active_count = UserSandbox.query.filter(
        UserSandbox.user_id == user_id,
        UserSandbox.expires_at > datetime.utcnow()
    ).count()
    pods_active = _count_user_pods(user_id)
    if active_count >= MAX_ACTIVE_SANDBOXES or pods_active >= MAX_ACTIVE_SANDBOXES:
        raise RuntimeError('Достигнут лимит активных песочниц')

    session_id = str(uuid.uuid4())
    pod_name = f"mp-{session_id}"

    if docker_mode:
        # Для docker-режима: start-docker.sh поднимает dockerd, грузит pre-baked
        # images и создаёт маркер /tmp/.docker-ready. Затем стартуем tmux.
        container_command = [
            "bash", "-c",
            "export LANG=C.UTF-8 LC_ALL=C.UTF-8; sudo /usr/local/bin/start-docker.sh && "
            "tmux new-session -d -s shared bash && "
            "while true; do sleep 3600; done"
        ]
    else:
        container_command = [
            "bash", "-c",
            "export LANG=C.UTF-8 LC_ALL=C.UTF-8; tmux new-session -d -s shared bash && while true; do sleep 3600; done"
        ]

    pod_manifest = {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {
            "name": pod_name,
            "namespace": namespace,
            "labels": {"app": "sandbox", "session": session_id, "user": user_id, "multiplayer": "true"}
        },
        "spec": {
            "serviceAccountName": service_account_name,
            "automountServiceAccountToken": False,
            "containers": [{
                "name": "sandbox",
                "image": image,
                "imagePullPolicy": "Never",
                "command": container_command,
                "resources": {
                    "limits": {"cpu": "400m", "memory": docker_mem_limit if docker_mode else "1024Mi"},
                    "requests": {"cpu": "100m", "memory": docker_mem_request if docker_mode else "256Mi"}
                },
                "securityContext": sec_ctx,
            }],
            "restartPolicy": "Never"
        }
    }

    # Комнатам под из тёплого пула не подходит: под пула запущен без
    # tmux-сессии "shared", поэтому терминал комнаты в нём не работает.
    use_pool = False
    pod_name = None
    if use_pool:
        pod_name = _get_pool_pod(session_id, user_id)
    if pod_name:
        logger.info("Using pre-warmed pod %s", pod_name)
    else:
        try:
            if namespace == "docker":
                r = sc_docker_create({
                    "image": image,
                    "session_id": session_id,
                    "user_id": user_id,
                    "name": pod_manifest["metadata"]["name"],
                    "mem_limit_mb": 2048 if docker_mode else 1024,
                    "cpu": 1.0,
                    "command": container_command,
                    "labels": {"multiplayer": "true"},
                })
                if r.status_code != 201:
                    raise RuntimeError(f"Failed to create docker sandbox: {r.text}")
                pod_name = pod_manifest["metadata"]["name"]
            else:
                r = sc_create_pod(namespace, pod_manifest)
                if r.status_code != 201:
                    raise RuntimeError(f"Failed to create pod: {r.text}")
                pod_name = pod_manifest["metadata"]["name"]
        except Exception as e:
            raise RuntimeError(f"Failed to create sandbox: {e}")

    # ВАЖНО: ждём, пока pod станет Ready, иначе copy_script_to_pod падает.
    if not wait_for_pod_ready(pod_name, namespace, timeout=120):
        sc_delete_pod(namespace, pod_name)
        raise RuntimeError(f"Pod {pod_name} did not become ready")

    # Копируем скрипты в под ПЕРЕД их выполнением.
    # ВАЖНО: copy_script_to_pod обязателен — без него /tmp/break.sh не существует.
    for sname, scontent in scripts.items():
        if sname == 'description.md':
            continue
        if not copy_script_to_pod(pod_name, namespace, sname, scontent):
            logger.error("Failed to copy %s to multiplayer pod %s", sname, pod_name)

    if docker_mode:
        if not wait_for_docker_daemon_ready(pod_name, namespace, timeout=120):
            logger.error("Docker daemon не готов в %s/%s", namespace, pod_name)
            sc_delete_pod(namespace, pod_name)
            raise RuntimeError("Docker daemon not ready in multiplayer pod")

    if 'break.sh' in scripts:
        exec_in_pod(pod_name, namespace, ['/tmp/break.sh'], timeout=180)
    elif 'setup.sh' in scripts:
        exec_in_pod(pod_name, namespace, ['/tmp/setup.sh'], timeout=180)

    expires_at = datetime.utcnow() + timedelta(hours=2)
    sandbox = UserSandbox(
        user_id=user_id,
        container_id=pod_name,
        session_id=session_id,
        scenario_type=scenario_type,
        scenario_name=scenario_name,
        expires_at=expires_at,
        namespace=namespace,
        xp_awarded=False
    )
    db.session.add(sandbox)
    db.session.commit()

    return {
        'status': 'success',
        'session_id': session_id,
        'ws_url': f'wss://penguinforge.ru/terminal/{session_id}',
        'expires_at': expires_at.isoformat()
    }


_SAFE_SCRIPT_CHARS = frozenset(
    "abcdefghijklmnopqrstuvwxyz"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "0123456789"
    "_.-"
)


def _safe_script_name(name) -> bool:
    return (
        isinstance(name, str)
        and 0 < len(name) <= 128
        and name not in (".", "..")
        and set(name) <= _SAFE_SCRIPT_CHARS
    )


def _create_rws_sandbox(user_id, data):
    _cleanup_expired_sandboxes(user_id)
    scenario_name = data.get('scenario')
    weak_themes = data.get('weak_themes', False)
    # === Конструктор: скрипты от клиента, БЕЗ privileged ===
    scripts = data.get('scripts')
    if scripts and isinstance(scripts, dict):
        if len(scripts) > 20:
            return jsonify({'error': 'Слишком много скриптов (макс. 20)'}), 400
        for _name, _content in scripts.items():
            if not _safe_script_name(_name):
                return jsonify({'error': 'Недопустимое имя скрипта'}), 400
            if not isinstance(_content, str) or len(_content) > 64 * 1024:
                return jsonify({'error': 'Недопустимый размер скрипта'}), 400
        sandbox_type = data.get('sandbox_type') or None
        requires_systemd = bool(data.get('requires_systemd'))
        scenario_data = {
            'scripts': scripts,
            'type': 'rws',
            'run_setup': bool(data.get('run_setup')),
            'sandbox_type': sandbox_type,
            'requires_systemd': requires_systemd,
            'required_capabilities': [],
        }
        heavy = bool(sandbox_type) or requires_systemd
        _name = data.get('scenario') or f"custom-rws-{uuid.uuid4().hex[:6]}"
        quest = IncidentQuest.query.filter_by(title=_name).first()
        if quest:
            quest.scenario_data = scenario_data
            quest.story = data.get('description') or _name
            db.session.commit()
        else:
            quest = IncidentQuest(
                id=str(uuid.uuid4()),
                title=_name,
                story=data.get('description') or _name,
                scenario_data=scenario_data,
                difficulty='middle',
                themes=[],
                used=False,
            )
            db.session.add(quest)
            db.session.commit()
        quest_id = quest.id
        try:
            result = create_sandbox_dynamic(
                user_id=user_id,
                scenario_name=_name,
                scenario_data=scenario_data,
                quest_id=quest_id
            )
            return jsonify(result), 201
        except RuntimeError as e:
            if 'лимит' in str(e).lower():
                return jsonify({'error': 'У вас уже 3 активные песочницы. Завершите одну и попробуйте снова.'}), 429
            return jsonify({'error': str(e)}), 500
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    # ================================================

    payload = {
        'type': 'rws',
        'include_scripts': True,
        'primitive_type': 'rws',
        'level': None
    }
    if scenario_name:
        payload['primitives'] = [scenario_name]
    elif weak_themes:
        from collections import Counter
        from models import ExerciseResult, Exercise, LinuxCommand
        errors = ExerciseResult.query.filter_by(user_id=user_id, is_correct=False)\
            .order_by(ExerciseResult.created_at.desc()).limit(50).all()
        categories = []
        for err in errors:
            exercise = db.session.get(Exercise, err.exercise_id)
            if exercise:
                cmd = db.session.get(LinuxCommand, exercise.command_id)
                if cmd:
                    categories.append(cmd.category)
        themes = [t[0] for t in Counter(categories).most_common(3)]
        if themes:
            payload['themes'] = themes
    else:
        payload['count'] = 3

    try:
        resp = requests.post('http://generator:5001/generate', headers=_internal_headers(), json=payload, timeout=5)
        resp.raise_for_status()
        gen_data = resp.json()
        mocks_list = gen_data.get('mocks', [])
        scripts = gen_data.get('scripts', {})
        sandbox_type = gen_data.get('sandbox_type')
        scenario_name = gen_data.get('description', f'rws-{uuid.uuid4().hex[:8]}')[:100]
    except requests.RequestException:
        return jsonify({'error': 'Generator unavailable'}), 503

    scenario_data = {
        'scripts': scripts,
        'type': 'rws',
        'sandbox_type': sandbox_type,
        'requires_systemd': False,
    }

    mocks_dir = os.path.join(BASE_DIR, 'scenarios', 'mocks')
    for mock in mocks_list:
        mock_file = f"{mock}.py"
        mock_path = os.path.join(mocks_dir, mock_file)
        if os.path.exists(mock_path):
            with open(mock_path, 'r') as f:
                scenario_data['scripts'][mock_file] = f.read()

    quest = IncidentQuest.query.filter_by(title=scenario_name).first()
    if not quest:
        quest = IncidentQuest(
            id=str(uuid.uuid4()),
            title=(scenario_name or 'generated')[:250],
            story=scripts.get('description.md', '') or scenario_name or 'Generated scenario',
            scenario_data=scenario_data,
            difficulty='junior',
            themes=[],
            used=False,
        )
        db.session.add(quest)
        db.session.commit()

    try:
        result = create_sandbox_dynamic(user_id=user_id,
                                        scenario_name=scenario_name,
                                        scenario_data=scenario_data,
                                        quest_id=quest.id)
        return jsonify(result), 201
    except RuntimeError as e:
        if 'лимит' in str(e).lower():
            return jsonify({'error': str(e)}), 429
        return jsonify({'error': str(e)}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500


def _get_ai_explanation(user_id, session_id, output):
    try:
        user = db.session.get(User, user_id)
        level = user.current_level if user else 'junior'
        resp = requests.post(
            "http://ai-tutor:5002/explain",
            json={"user_id": user_id, "sandbox_id": session_id, "user_level": level},
            headers=_internal_headers(),
            timeout=10
        )
        if resp.status_code == 200:
            return resp.json().get("explanation", "")
    except Exception as e:
        current_app.logger.warning(f"AI explanation failed: {e}")
    return None


# ================== Routes ==================

@bp.route('/<session_id>/ws-token', methods=['POST'])
@jwt_required()
def get_ws_token(session_id):
    """Выдаёт короткоживущий JWT для подключения к WebSocket-терминалу (sandbox-controller)."""
    user_id = get_jwt_identity()
    
    sandbox = UserSandbox.query.filter_by(session_id=session_id).first()
    if not sandbox:
        # Если песочницы нет, но комната есть — удаляем "мертвую" комнату
        room = MultiplayerRoom.query.filter_by(sandbox_session_id=session_id).first()
        if room:
            MultiplayerChat.query.filter_by(room_id=room.room_id).delete()
            MultiplayerParticipant.query.filter_by(room_id=room.room_id).delete()
            db.session.delete(room)
            db.session.commit()
            return jsonify({'error': 'Комната была удалена, так как песочница упала. Создайте новую.'}), 404
        return jsonify({'error': 'Sandbox not found or already destroyed'}), 404
        
    if sandbox.expires_at < datetime.utcnow():
        return jsonify({'error': 'Sandbox expired'}), 403

    if sandbox.container_id.startswith('mp-'):
        room = MultiplayerRoom.query.filter_by(sandbox_session_id=session_id).first()
        if not room:
            return jsonify({'error': 'Room not found'}), 404
        
        is_creator = (sandbox.user_id == user_id)
        participant = MultiplayerParticipant.query.filter_by(
            room_id=room.room_id, user_id=user_id
        ).first()
        
        if not is_creator and not participant:
            return jsonify({'error': 'Not a member of this room'}), 403
            
        ws_payload = {
            'user_id': user_id,
            'session_id': session_id,
            'multiplayer': True,
            'exp': datetime.utcnow() + timedelta(minutes=5)
        }
    else:
        if sandbox.user_id != user_id:
            return jsonify({'error': 'Not authorized'}), 403
            
        ws_payload = {
            'user_id': user_id,
            'session_id': session_id,
            'exp': datetime.utcnow() + timedelta(minutes=5)
        }

    ws_token = pyjwt.encode(
        ws_payload,
        os.environ['JWT_SECRET_KEY'],
        algorithm='HS256'
    )
    return jsonify({'ws_token': ws_token}), 200


@bp.route('/create', methods=['POST'])
@jwt_required()
@limiter.limit("10 per minute")
def create_sandbox():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    scenario_type = data.get('type', 'free')
    scenario_name = data.get('scenario') if scenario_type != 'free' else None

    if scenario_type == 'rws':
        return _create_rws_sandbox(user_id, data)
    if scenario_type in ('lab', 'chaos') and not scenario_name:
        return jsonify({'error': 'scenario name required'}), 400

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    # Страховка: чистим просроченные сессии пользователя, иначе копятся
    _cleanup_expired_sandboxes(user_id)

    MAX_ACTIVE_SANDBOXES = 3
    active_count = UserSandbox.query.filter(
        UserSandbox.user_id == user_id,
        UserSandbox.expires_at > datetime.utcnow()
    ).count()
    pods_active = _count_user_pods(user_id)
    if active_count >= MAX_ACTIVE_SANDBOXES or pods_active >= MAX_ACTIVE_SANDBOXES:
        return jsonify({'error': 'Достигнут лимит активных песочниц'}), 429

    if data.get('weak_themes'):
        from collections import Counter
        from models import ExerciseResult, Exercise, LinuxCommand

        errors = ExerciseResult.query.filter_by(user_id=user_id, is_correct=False)\
            .order_by(ExerciseResult.created_at.desc()).limit(50).all()
        categories = []
        for err in errors:
            exercise = db.session.get(Exercise, err.exercise_id)
            if exercise:
                cmd = db.session.get(LinuxCommand, exercise.command_id)
                if cmd:
                    categories.append(cmd.category)
        themes = [t[0] for t in Counter(categories).most_common(3)]
        if not themes:
            return jsonify({'error': 'Пока недостаточно данных для анализа слабых мест. Попробуйте выполнить больше упражнений.'}), 200

        try:
            resp = requests.post('http://generator:5001/generate', headers=_internal_headers(), json={
                'type': 'chaos',
                'themes': themes,
                'include_scripts': True
            }, timeout=5)
            resp.raise_for_status()
            gen_data = resp.json()
        except requests.RequestException:
            return jsonify({'error': 'Generator unavailable'}), 503

        scripts = gen_data.get('scripts')
        if not scripts:
            return jsonify({'error': 'Generator returned no scripts'}), 500

        scenario_data = {
            'scripts': scripts,
            'type': 'chaos',
            'sandbox_type': gen_data.get('sandbox_type')
        }

        try:
            result = create_sandbox_dynamic(user_id=user_id,
                                            scenario_name=f"weak-{uuid.uuid4()}",
                                            scenario_data=scenario_data,
                                            quest_id=None)
            return jsonify(result), 201
        except RuntimeError as e:
            if 'лимит' in str(e).lower():
                return jsonify({'error': str(e)}), 429
            return jsonify({'error': str(e)}), 500
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    image = "linux-mastery-sandbox:stable"
    scenario_dir = None
    dns_config = {}
    cka_mode = False
    docker_mode = False
    systemd_mode = False

    if scenario_type in ('lab', 'chaos'):
        scenario_dir = find_scenario_dir(scenario_type, scenario_name)
        if not scenario_dir:
            return jsonify({'error': f'Scenario {scenario_name} not found'}), 404
        folder_name = scenario_dir.name

        # Приоритет: sandbox_type из metadata.yaml > префикс имени папки.
        # Это позволяет сценариям с любым именем (container_restart_investigation)
        # использовать docker-образ через metadata.
        meta_sandbox_type = None
        meta_requires_systemd = False
        meta_path = scenario_dir / 'metadata.yaml'
        if meta_path.exists():
            try:
                import yaml as _yaml
                meta = _yaml.safe_load(meta_path.read_text()) or {}
                meta_sandbox_type = meta.get('sandbox_type')
                meta_requires_systemd = bool(meta.get('requires_systemd'))
            except Exception:
                pass

        effective_type = meta_sandbox_type
        if not effective_type:
            if folder_name.startswith(("k8s-", "kubernetes-", "k8s_", "kubernetes_")):
                effective_type = 'k8s'
            elif folder_name.startswith(("terraform-", "terraform_")):
                effective_type = 'terraform'
            elif folder_name.startswith(("docker-", "docker_")):
                effective_type = 'docker'

        if effective_type == 'k8s':
            image = "linux-mastery-sandbox-cka:stable"
            dns_config = {"dnsPolicy": "Default"}
            cka_mode = True
        elif effective_type == 'terraform':
            image = "linux-mastery-sandbox-terraform:stable"
        elif effective_type == 'docker':
            image = "linux-mastery-sandbox-docker:stable"
            docker_mode = True
        if meta_requires_systemd:
            systemd_mode = True
        # Автодетект: если скрипты сценария используют systemd — нужен systemd-образ.
        if not systemd_mode:
            try:
                for _fn in ('setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'solve.sh'):
                    _p = scenario_dir / _fn
                    if _p.exists():
                        _t = _p.read_text(errors='ignore')
                        if 'systemctl' in _t or '/etc/systemd' in _t:
                            systemd_mode = True
                            break
            except Exception:
                pass
        if systemd_mode:
            image = "linux-mastery-sandbox-systemd:stable"
    net_admin_mode = False
    try:
        for _fn in ('setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'solve.sh'):
            _p = scenario_dir / _fn
            if _p.exists() and 'iptables' in _p.read_text(errors='ignore'):
                net_admin_mode = True
                break
    except Exception:
        pass
    if cka_mode or systemd_mode:
        sec_ctx = {"privileged": True, "runAsUser": 0}
        pod_command = None
    elif docker_mode:
        # docker load делает mount --make-rprivate / — kubelet блокирует
        # для непривилегированных подов. CAP_SYS_ADMIN недостаточно,
        # нужен privileged: true. Песочница изолирована в sandboxes-privileged.
        sec_ctx = {"privileged": True, "runAsUser": 0}
        pod_command = None
        # Docker vfs + load нескольких tar требует больше памяти
        docker_mem_limit = "2048Mi"
        docker_mem_request = "512Mi"
    else:
        sec_ctx = {"runAsUser": 0}
        pod_command = ["bash", "-c", "while true; do sleep 3600; done"]
        if net_admin_mode:
            sec_ctx["capabilities"] = {"add": ["NET_ADMIN", "NET_RAW"]}

    session_id = str(uuid.uuid4())
    pod_name = f"sandbox-{session_id}"

    sandbox_namespace = "sandboxes"
    service_account_name = "sandbox-sa"
    if cka_mode or docker_mode or systemd_mode or net_admin_mode:
        sandbox_namespace = "sandboxes-privileged"
        service_account_name = "privileged-sandbox-sa"
    if (cka_mode or docker_mode or systemd_mode) and USE_DOCKER_HEAVY:
        sandbox_namespace = "docker"

    _is_heavy = bool(cka_mode or docker_mode or systemd_mode)
    if _is_heavy and not _heavy_slot_acquire(user_id):
        return jsonify({'error': 'Дождитесь подготовки предыдущего сценария (до 2 минут)'}), 429

    pod_manifest = {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {
            "name": pod_name,
            "namespace": sandbox_namespace,
            "labels": {
                "app": "sandbox",
                "session": session_id,
                "user": user_id
            }
        },
        "spec": {
            "serviceAccountName": service_account_name,
            "automountServiceAccountToken": False,
            **dns_config,
            "containers": [{
                "name": "sandbox",
                "image": image,
                "imagePullPolicy": "Never",
                "command": pod_command,
                "resources": {
                    "limits": {"cpu": "200m", "memory": docker_mem_limit if docker_mode else "1024Mi"},
                    "requests": {"cpu": "100m", "memory": docker_mem_request if docker_mode else "256Mi"}
                },
                "securityContext": sec_ctx,
                "volumeMounts": [{
                    "name": "cgroup",
                    "mountPath": "/sys/fs/cgroup",
                    "readOnly": False
                }] if cka_mode else []
            }],
            "volumes": [{
                "name": "cgroup",
                "hostPath": {
                    "path": "/sys/fs/cgroup",
                    "type": "Directory"
                }
            }] if cka_mode else [],
            "restartPolicy": "Never"
        }
    }

    try:
        if sandbox_namespace == "docker":
            r = sc_docker_create({
                "image": image,
                "session_id": session_id,
                "user_id": user_id,
                "name": pod_name,
                "mem_limit_mb": 2048 if docker_mode else 1536,
                "cpu": 1.0,
            })
            if r.status_code != 201:
                logger.error("Failed to create docker sandbox: %s", r.text)
                return jsonify({'error': f'Failed to create docker sandbox: {r.text}'}), 500
        else:
            r = sc_create_pod(sandbox_namespace, pod_manifest)
            if r.status_code != 201:
                logger.error("Failed to create pod: %s", r.text)
                return jsonify({'error': f'Failed to create pod: {r.text}'}), 500
    except Exception as e:
        logger.error("Failed to create sandbox: %s", e)
        return jsonify({'error': f'Failed to create sandbox: {e}'}), 500

    if not wait_for_pod_ready(pod_name, sandbox_namespace):
        logger.error("Pod did not become ready: %s", pod_name)
        return jsonify({
            'error': 'Pod did not become ready',
            'pod_name': pod_name,
            'namespace': sandbox_namespace,
            'status': 'unknown'
        }), 500

    # Docker-песочницы: ждём готовности dockerd перед запуском break/setup.
    if docker_mode:
        if not wait_for_docker_daemon_ready(pod_name, sandbox_namespace, timeout=90):
            logger.error("Docker daemon not ready in %s", pod_name)
            return jsonify({
                'error': 'Docker daemon not ready in pod',
                'pod_name': pod_name,
            }), 500

    if cka_mode:
        try:
            from queue_client import get_redis
            get_redis().setex(f"sandbox_init:{pod_name}", 900, "1")
        except Exception:
            pass

        def init_cka_scenario():
            if not wait_for_k3s_ready(pod_name, sandbox_namespace, timeout=300):
                logger.error("K3s не стал ready, сценарий не инициализирован")
                return
            try:
                from queue_client import get_redis
                get_redis().setex(f"sandbox_ready:{pod_name}", 900, "1")
            except Exception:
                pass
            script_name = 'break.sh' if scenario_type == 'chaos' else 'setup.sh'
            script_path = scenario_dir / script_name if scenario_dir else None
            if script_path and script_path.exists():
                with open(script_path, 'r') as f:
                    content = f.read()
                if copy_script_to_pod(pod_name, sandbox_namespace, script_name, content, cka_mode=True):
                    rc, out = exec_in_pod(pod_name, sandbox_namespace, [f'/tmp/{script_name}'], timeout=180)
                    logger.info("CKA init script %s finished with rc=%d, output=%s", script_name, rc, out[:200])
                else:
                    logger.error("Failed to copy %s to CKA pod", script_name)
            else:
                logger.info("No %s for this scenario, skipping", script_name)

        import threading
        threading.Thread(target=init_cka_scenario, daemon=True).start()
    else:
        if scenario_type in ('lab', 'chaos'):
            def copy_script(script_name):
                script_path = scenario_dir / script_name
                if not script_path.exists():
                    return False
                with open(script_path, 'r') as f:
                    content = f.read()
                return copy_script_to_pod(pod_name, sandbox_namespace, script_name, content)

            if scenario_type == 'chaos':
                if not copy_script('break.sh'):
                    sc_delete_pod(sandbox_namespace, pod_name)
                    return jsonify({'error': 'break.sh missing'}), 500
                exec_in_pod(pod_name, sandbox_namespace, ['/tmp/break.sh'], timeout=180)
            elif scenario_type == 'lab':
                if copy_script('setup.sh'):
                    exec_in_pod(pod_name, sandbox_namespace, ['/tmp/setup.sh'])

            if not copy_script('check.sh'):
                sc_delete_pod(sandbox_namespace, pod_name)
                return jsonify({'error': 'check.sh missing'}), 500

    expires_at = datetime.utcnow() + timedelta(minutes=60)
    sandbox = UserSandbox(
        user_id=user_id,
        container_id=pod_name,
        session_id=session_id,
        scenario_type=scenario_type,
        scenario_name=scenario_name,
        expires_at=expires_at,
        namespace=sandbox_namespace,
        xp_awarded=False
    )
    db.session.add(sandbox)
    audit_logger.info(json.dumps({
        "event": "sandbox_created",
        "user_id": user_id,
        "session_id": session_id,
        "scenario_type": scenario_type,
        "namespace": sandbox_namespace
    }))
    db.session.commit()

    try:
        if scenario_dir:
            desc = read_file(scenario_dir / 'description.md')
            if not desc:
                desc = f"Задание: {scenario_name}"
        else:
            desc = "Свободная практика – выполняйте любые команды."
        requests.post(
            "http://ai-tutor:5002/init-task",
            json={
                "user_id": user_id,
                "sandbox_id": session_id,
                "task_description": desc
            },
            headers=_internal_headers(),
            timeout=3
        )
    except Exception as e:
        current_app.logger.warning(f"Failed to send task description to ai-tutor: {e}")

    return jsonify({
        'status': 'success',
        'session_id': session_id,
        'ws_url': f'wss://penguinforge.ru/terminal/{session_id}',
        'expires_at': expires_at.isoformat(),
        'message': 'Sandbox создан!'
    })


@bp.route('/create-async', methods=['POST'])
@jwt_required()
@limiter.limit("10 per minute")
def create_sandbox_async():
    """Async-создание песочницы через Redis Queue.

    Возвращает 202 + job_id. Студент поллит /status/<job_id>.

    Поддерживает только lab/chaos/free. Для rws/weak_themes — старый /create.
    """
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    scenario_type = data.get('type', 'free')
    scenario_name = data.get('scenario') if scenario_type != 'free' else None

    if scenario_type in ('lab', 'chaos') and not scenario_name:
        return jsonify({'error': 'scenario name required'}), 400

    if scenario_type not in ('lab', 'chaos', 'free'):
        return jsonify({
            'error': 'Async режим поддерживает lab/chaos/free. Для rws используйте /create.'
        }), 400

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    MAX_ACTIVE_SANDBOXES = 3
    active_count = UserSandbox.query.filter(
        UserSandbox.user_id == user_id,
        UserSandbox.expires_at > datetime.utcnow()
    ).count()
    pods_active = _count_user_pods(user_id)
    if active_count >= MAX_ACTIVE_SANDBOXES or pods_active >= MAX_ACTIVE_SANDBOXES:
        return jsonify({'error': 'Достигнут лимит активных песочниц'}), 429

    # Проверяем, что сценарий существует (быстрый sanity-check)
    if scenario_type in ('lab', 'chaos'):
        if not find_scenario_dir(scenario_type, scenario_name):
            return jsonify({'error': f'Scenario {scenario_name} not found'}), 404

    from queue_client import get_queue

    try:
        job = get_queue().enqueue(
            'queue_worker.create_sandbox_task',
            user_id=user_id,
            scenario_type=scenario_type,
            scenario_name=scenario_name,
            job_timeout=600,
            result_ttl=3600,
        )
    except Exception as e:
        logger.error("Failed to enqueue: %s", e)
        return jsonify({'error': f'Queue error: {e}'}), 503

    return jsonify({
        'job_id': job.id,
        'status': 'queued',
        'poll_url': f'/api/sandbox/status/{job.id}',
        'message': 'Песочница создаётся. Опрашивайте статус.'
    }), 202


@bp.route('/status/<job_id>', methods=['GET'])
@jwt_required()
def get_job_status(job_id):
    """Статус задачи создания песочницы.

    Возвращает: queued | started | finished | failed
    """
    user_id = get_jwt_identity()

    from queue_client import get_queue
    from rq.job import Job
    from rq.exceptions import NoSuchJobError

    try:
        job = Job.fetch(job_id, connection=get_queue().connection)
    except NoSuchJobError:
        return jsonify({'error': 'Job not found'}), 404

    # Проверка: job принадлежит этому пользователю
    if job.kwargs.get('user_id') != user_id:
        return jsonify({'error': 'Forbidden'}), 403

    status = job.get_status(refresh=True)
    result = None
    error = None

    if status == 'finished':
        result = job.result
    elif status == 'failed':
        try:
            error = str(job.exc_info)[:500] if job.exc_info else 'Unknown error'
        except Exception:
            error = 'Unknown error'

    return jsonify({
        'job_id': job_id,
        'status': status,
        'result': result,
        'error': error,
    }), 200


@bp.route('/destroy/<session_id>', methods=['DELETE'])
@jwt_required()
def destroy(session_id):
    """Идемпотентное уничтожение песочницы.

    Фронт может послать DELETE несколько раз (закрытие модалки + beforeunload),
    поэтому 200 всегда, если под уже удалён или запись пропала.
    """
    user_id = get_jwt_identity()
    sandbox = UserSandbox.query.filter_by(session_id=session_id).first()

    if not sandbox:
        return jsonify({'message': 'Sandbox already destroyed'}), 200

    if sandbox.container_id.startswith('mp-'):
        room = MultiplayerRoom.query.filter_by(sandbox_session_id=session_id).first()
        if room:
            if room.created_by == user_id:
                try:
                    sc_delete_pod(sandbox.namespace, sandbox.container_id)
                except Exception as e:
                    logger.warning("sc_delete_pod failed: %s", e)
                MultiplayerChat.query.filter_by(room_id=room.room_id).delete()
                MultiplayerParticipant.query.filter_by(room_id=room.room_id).delete()
                db.session.delete(room)
                db.session.delete(sandbox)
                db.session.commit()
                return jsonify({'message': 'Room and sandbox destroyed'}), 200
            else:
                MultiplayerParticipant.query.filter_by(room_id=room.room_id, user_id=user_id).delete()
                db.session.commit()
                return jsonify({'message': 'Left room'}), 200

    if sandbox.user_id != user_id:
        return jsonify({'error': 'Not authorized'}), 403

    try:
        _del = sc_delete_pod(sandbox.namespace, sandbox.container_id)
        if _del.status_code not in (200, 204, 404):
            logger.error("delete pod status %s for %s/%s: %s",
                         _del.status_code, sandbox.namespace, sandbox.container_id, _del.text[:200])
            sandbox.expires_at = datetime.utcnow()
            db.session.commit()
            return jsonify({'error': 'Не удалось завершить песочницу, попробуйте ещё раз'}), 500
    except Exception as e:
        logger.error("sc_delete_pod failed for %s/%s: %s", sandbox.namespace, sandbox.container_id, e)
        # Не блокируем слот: помечаем истёкшей, уборщик добьёт автоматически.
        sandbox.expires_at = datetime.utcnow()
        db.session.commit()
        return jsonify({'error': 'Не удалось завершить песочницу, попробуйте ещё раз'}), 500

    # Сигнал фоновому ожиданию k3s: песочница закрыта, ждать нечего.
    try:
        from queue_client import get_redis
        get_redis().setex(f"wait_cancel:{sandbox.container_id}", 900, "1")
    except Exception:
        pass

    # Освобождаем слот тяжёлой песочницы.
    _heavy_slot_release(user_id)

    db.session.delete(sandbox)
    db.session.commit()
    return jsonify({'message': 'Sandbox уничтожен'}), 200


@bp.route('/ready/<session_id>', methods=['GET'])
@jwt_required()
def sandbox_ready_state(session_id):
    """Готова ли среда: лёгкие — сразу, тяжёлые — когда поднимется k3s."""
    user_id = get_jwt_identity()
    sandbox = UserSandbox.query.filter_by(user_id=user_id, session_id=session_id).first()
    if not sandbox:
        return jsonify({'error': 'Not found'}), 404
    try:
        from queue_client import get_redis
        rds = get_redis()
        pod = sandbox.container_id
        if not rds.exists(f"sandbox_init:{pod}"):
            return jsonify({'ready': True})
        if rds.exists(f"sandbox_ready:{pod}"):
            return jsonify({'ready': True})
        return jsonify({'ready': False})
    except Exception as e:
        logger.warning("ready check failed for %s: %s", session_id, e)
        return jsonify({'ready': True})


@bp.route('/check/<session_id>', methods=['POST'])
@jwt_required()
def check_sandbox(session_id):
    user_id = get_jwt_identity()
    sandbox = UserSandbox.query.filter_by(user_id=user_id, session_id=session_id).first()
    if not sandbox:
        return jsonify({'error': 'Not found'}), 404

    if sandbox.expires_at < datetime.utcnow():
        return jsonify({'error': 'Sandbox expired'}), 403

    try:
        from queue_client import get_redis
        _rds = get_redis()
        _pod = sandbox.container_id
        if _rds.exists(f"sandbox_init:{_pod}") and not _rds.exists(f"sandbox_ready:{_pod}"):
            return jsonify({
                'error': 'Сценарий ещё готовится: Kubernetes поднимается, подождите 1–2 минуты',
                'code': 'init_pending',
                'success': False
            }), 409
    except Exception:
        pass

    if sandbox.quest_id:
        # ВАЖНО: перекопировать check.sh из БД-описания квеста перед exec,
        # иначе студент с root в поде подменит скрипт на `exit 0`.
        quest = db.session.get(IncidentQuest, sandbox.quest_id)
        scripts = (quest.scenario_data or {}).get('scripts', {}) if quest else {}
        check_content = scripts.get('check.sh') if isinstance(scripts, dict) else None

        if not check_content:
            # Битый квест (без check.sh). Не 500, а понятная ошибка.
            logger.error("Quest %s has no check.sh — removing sandbox", sandbox.quest_id)
            try:
                sc_delete_pod(sandbox.namespace, sandbox.container_id)
            except Exception:
                pass
            db.session.delete(sandbox)
            db.session.commit()
            return jsonify({
                'error': 'Этот квест повреждён и был удалён. Откройте другой квест.',
                'code': 'quest_broken',
                'success': False,
                'output': '',
                'xp_earned': 0,
            }), 400

        copy_script_to_pod(
            sandbox.container_id, sandbox.namespace,
            "check.sh", check_content
        )
        exit_code, output = exec_in_pod(sandbox.container_id, sandbox.namespace, ['/tmp/check.sh'])
        success = (exit_code == 0)
        # XP за квест начисляется ТОЛЬКО в /api/investigations/<id>/complete.
        # Здесь — только проверка, без начисления и без установки xp_awarded.
        explanation = None
        if not success:
            explanation = _get_ai_explanation(user_id, session_id, output)
        return jsonify({
            'success': success,
            'output': output,
            'xp_earned': 0,
            'explanation': explanation
        })

    if sandbox.scenario_type not in ('lab', 'chaos') or not sandbox.scenario_name:
        return jsonify({'error': 'This sandbox has no check script'}), 400

    scenario_dir = find_scenario_dir(sandbox.scenario_type, sandbox.scenario_name)
    if not scenario_dir:
        return jsonify({'error': 'Scenario not found'}), 404

    check_script = scenario_dir / 'check.sh'
    if not check_script.exists():
        return jsonify({'error': 'check.sh missing'}), 500

    try:
        with open(check_script, 'r') as f:
            script_content = f.read()

        # CKA-режим определяется sandbox_type из metadata.yaml, а НЕ namespace.
        # В sandboxes-privileged живут также docker/systemd/terraform —
        # им подмена "kubectl" -> "k3s kubectl" только вредит.
        cka_mode = False
        meta_path = scenario_dir / 'metadata.yaml'
        if meta_path.exists():
            try:
                import yaml as _yaml
                with open(meta_path) as mf:
                    _meta = _yaml.safe_load(mf) or {}
                cka_mode = (_meta.get('sandbox_type') == 'k8s')
            except Exception as e:
                logger.warning("Failed to read metadata.yaml for %s: %s", scenario_dir, e)
                cka_mode = False

        if not copy_script_to_pod(sandbox.container_id, sandbox.namespace, "check.sh", script_content, cka_mode=cka_mode):
            return jsonify({'error': 'Failed to copy check.sh to pod'}), 500

        exit_code, output = exec_in_pod(sandbox.container_id, sandbox.namespace, ['/tmp/check.sh'])
        success = (exit_code == 0)
        explanation = None
        if not success:
            explanation = _get_ai_explanation(user_id, session_id, output)

        if success:
            locked = db.session.query(UserSandbox).filter_by(id=sandbox.id, xp_awarded=False).with_for_update().first()
            if locked:
                locked_user = db.session.query(User).filter_by(id=user_id).with_for_update().first()

                # XP-farming защита: XP начисляем только за первое прохождение
                # данного (scenario_type, scenario_name) у пользователя.
                already_awarded = False
                if sandbox.scenario_name:
                    existing = db.session.query(SandboxXpAward).filter_by(
                        user_id=user_id,
                        scenario_type=sandbox.scenario_type,
                        scenario_name=sandbox.scenario_name,
                    ).with_for_update().first()
                    already_awarded = existing is not None

                if locked_user and not already_awarded and sandbox.scenario_name:
                    locked_user.xp += 200
                    db.session.add(SandboxXpAward(
                        user_id=user_id,
                        scenario_type=sandbox.scenario_type,
                        scenario_name=sandbox.scenario_name,
                    ))
                locked.xp_awarded = True
                try:
                    progress_result = update_path_progress(
                        user_id=user_id,
                        item_type=sandbox.scenario_type,
                        item_id=sandbox.scenario_name
                    )
                    if not progress_result.get('updated'):
                        current_app.logger.warning(
                            "Sandbox check success, but path progress not updated: user=%s scenario=%s",
                            user_id, sandbox.scenario_name
                        )
                    if sandbox.scenario_type == 'chaos':
                        today = date.today()
                        pd = ProductionDay.query.filter_by(
                            user_id=user_id, date=today, is_completed=False
                        ).first()
                        if pd:
                            for scenario in pd.scenarios:
                                if (scenario['id'] == sandbox.scenario_name and
                                    not scenario.get('completed', False)):
                                    scenario['completed'] = True
                                    break
                except Exception as e:
                    current_app.logger.warning(f"Failed to update path progress: {e}")
                db.session.commit()
                logger.info("XP awarded: user=%s sandbox=%s", user_id, sandbox.id)
            else:
                logger.info("XP already awarded: sandbox=%s", sandbox.id)

        return jsonify({
            'success': success,
            'output': output,
            'xp_earned': 200 if success else 0,
            'explanation': explanation
        })
    except Exception as e:
        logger.exception("Ошибка при check_sandbox: %s", e)
        return jsonify({'error': str(e)}), 500


@bp.route('/labs', methods=['GET'])
@jwt_required()
def list_labs():
    scenarios = list_scenarios('lab')
    level = request.args.get('level')
    if level:
        # Scenario difficulty в файлах = junior/middle/senior.
        # НЕ используем to_difficulty (мапит junior→beginner, ломает фильтр).
        scenarios = [s for s in scenarios if s.get('difficulty') == level]
    return jsonify(scenarios), 200


@bp.route('/chaos', methods=['GET'])
@jwt_required()
def list_chaos():
    scenarios = list_scenarios('chaos')
    level = request.args.get('level')
    if level:
        scenarios = [s for s in scenarios if s.get('difficulty') == level]
    return jsonify(scenarios), 200


@bp.route('/blue-team', methods=['GET'])
@jwt_required()
def list_blue_team_scenarios():
    themes = {}
    base = SCENARIOS_DIR / 'blue-team'
    for stype in ('lab', 'chaos'):
        for level in ('junior', 'middle', 'senior'):
            level_dir = base / stype / level
            if not level_dir.exists():
                continue
            for d in level_dir.iterdir():
                if not d.is_dir() or not (d / 'check.sh').exists():
                    continue
                title = read_file(d / 'title') or d.name
                difficulty = read_file(d / 'difficulty') or 'beginner'
                desc = read_file(d / 'description.md') or ''
                prefix = d.name.split('-')[0]
                if prefix not in themes:
                    themes[prefix] = []
                scenario_id = read_file(d / 'id') or d.name
                preview = (desc[:150] + '...') if len(desc) > 150 else desc
                themes[prefix].append({
                    'id': scenario_id,
                    'name': d.name,
                    'title': title,
                    'difficulty': difficulty,
                    'difficulty_rank': read_difficulty_rank(d),
                    'description': desc,
                    'description_preview': preview,
                    'type': stype
                })
    result = [{'theme': k, 'scenarios': v} for k, v in sorted(themes.items())]
    return jsonify(result), 200


@bp.route('/rws', methods=['GET'])
@jwt_required()
def list_rws():
    try:
        resp = requests.get('http://generator:5001/primitives?type=rws', headers=_internal_headers(), timeout=5)
        if resp.status_code == 200:
            primitives = resp.json()
            return jsonify(primitives), 200
    except Exception:
        pass
    return jsonify([]), 200


@bp.route('/rate_primitive', methods=['POST'])
@jwt_required()
def rate_primitive():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    primitive_name = data.get('primitive_name')
    rating = data.get('rating')
    if not primitive_name or not isinstance(rating, int) or rating < 1 or rating > 5:
        return jsonify({'error': 'Invalid data'}), 400

    from models import PrimitiveRating
    existing = PrimitiveRating.query.filter_by(user_id=user_id, primitive_name=primitive_name).first()
    if existing:
        existing.rating = rating
    else:
        db.session.add(PrimitiveRating(
            user_id=user_id,
            primitive_name=primitive_name,
            rating=rating
        ))
    db.session.commit()

    avg_rating = db.session.query(func.avg(PrimitiveRating.rating)).filter(
        PrimitiveRating.primitive_name == primitive_name
    ).scalar()
    if avg_rating and avg_rating < 3.0:
        hidden_file = os.path.join(current_app.config['GENERATED_PRIMITIVES_DIR'], 'hidden.txt')
        with open(hidden_file, 'a') as f:
            f.write(f"{primitive_name}\n")

    return jsonify({'message': 'Rating recorded'}), 200
