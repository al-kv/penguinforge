from gevent import monkey
monkey.patch_all()
import os
import re
import time
import shlex
import docker
import logging
import json  # <--- ДОБАВЛЕН ИМПОРТ JSON

from flask import Flask, request, jsonify
from flask_sock import Sock
from kubernetes import client, config
from kubernetes.client.rest import ApiException
from kubernetes.stream import stream
import jwt as pyjwt
import gevent
import requests

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s: %(message)s')
logger = logging.getLogger("sandbox-controller")


def _tutor_report_command(user_id, session_id, cmd):
    """Отправляет команду в AI-тутор (история для /explain)."""
    cmd = (cmd or "").strip()
    if not cmd:
        return
    low = cmd.lower()
    if "password" in low or "passwd" in low:
        cmd = "<скрыто>"
    def _send():
        try:
            requests.post(
                "http://ai-tutor:5002/event",
                json={"user_id": str(user_id), "sandbox_id": session_id,
                      "event_type": "command", "data": cmd[:300],
                      "user_level": "junior"},
                headers={"X-Internal-Token": INTERNAL_TOKEN},
                timeout=2,
            )
        except Exception as _e:
            logger.debug("tutor event send failed: %s", _e)
    gevent.spawn(_send)


class _CmdBuf:
    """Копит посимвольный ввод терминала до Enter."""
    def __init__(self, user_id, session_id):
        self.buf = ""
        self.user_id = user_id
        self.session_id = session_id

    def feed(self, data):
        try:
            t = data.decode("utf-8", "ignore") if isinstance(data, (bytes, bytearray)) else str(data)
        except Exception:
            return
        t = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", t).replace("\x1b", "")
        for ch in t:
            if ch in ("\r", "\n"):
                cmd = self.buf.strip()
                self.buf = ""
                if cmd:
                    _tutor_report_command(self.user_id, self.session_id, cmd)
            elif ch in ("\x7f", "\b"):
                self.buf = self.buf[:-1]
            elif ch in ("\x03", "\x15"):
                self.buf = ""
            elif ch.isprintable():
                self.buf += ch

app = Flask(__name__)
sock = Sock()
sock.init_app(app)

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")
JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "")

if not INTERNAL_TOKEN:
    raise SystemExit("FATAL: INTERNAL_TOKEN is not set.")
if not JWT_SECRET_KEY:
    raise SystemExit("FATAL: JWT_SECRET_KEY is not set.")

SAFE_SCRIPT_NAME_RE = re.compile(r'^[a-zA-Z0-9_.-]{1,128}$')
SAFE_NAMESPACE_RE = re.compile(r'^[a-z0-9-]{1,63}$')
SAFE_POD_NAME_RE = re.compile(r'^[a-z0-9.-]{1,253}$')

def _check_token():
    import secrets as _secrets
    provided = request.headers.get("X-Internal-Token", "")
    try:
        return _secrets.compare_digest(provided, INTERNAL_TOKEN)
    except TypeError:
        return False

@app.before_request
def _require_token():
    if request.path == "/health" or request.path.startswith("/terminal/"):
        return None
    if not _check_token():
        return jsonify({"error": "Forbidden"}), 403
    return None

k8s_core = None
try:
    if 'KUBERNETES_SERVICE_HOST' in os.environ:
        config.load_incluster_config()
    else:
        config.load_kube_config()
    k8s_core = client.CoreV1Api()
except Exception as e:
    logger.warning("Kubernetes config not loaded: %s", e)

@app.get("/health")
def health():
    return {"status": "ok", "k8s": k8s_core is not None}

@app.post("/pods")
def create_pod():
    data = request.get_json() or {}
    namespace = data.get("namespace")
    manifest = data.get("manifest")
    if not namespace or not manifest:
        return jsonify({"error": "namespace and manifest required"}), 400
    if not SAFE_NAMESPACE_RE.match(namespace):
        return jsonify({"error": "invalid namespace"}), 400
    try:
        k8s_core.create_namespaced_pod(namespace, manifest)
        return jsonify({"status": "created", "name": manifest["metadata"]["name"]}), 201
    except ApiException as e:
        logger.error("create_pod error: %s", e)
        return jsonify({"error": str(e), "status": e.status}), 500

@app.delete("/pods/<namespace>/<pod_name>")
def delete_pod(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"error": "invalid"}), 400
    if namespace == "docker":
        return _docker_delete(pod_name)
    try:
        k8s_core.delete_namespaced_pod(pod_name, namespace)
        return jsonify({"status": "deleted"}), 200
    except ApiException as e:
        if e.status == 404:
            return jsonify({"status": "not_found"}), 404
        logger.error("delete_pod error: %s", e)
        return jsonify({"error": str(e), "status": e.status}), 500

@app.get("/pods/<namespace>")
def list_pods(namespace):
    if not SAFE_NAMESPACE_RE.match(namespace):
        return jsonify({"error": "invalid namespace"}), 400
    selector = request.args.get("selector", "")
    try:
        pods = k8s_core.list_namespaced_pod(namespace, label_selector=selector)
        # Под с deletionTimestamp уже удаляется и не должен занимать лимит.
        names = [p.metadata.name for p in pods.items if p.metadata.deletion_timestamp is None]
        return jsonify(names), 200
    except ApiException as e:
        return jsonify({"error": str(e)}), 500

@app.get("/pods/<namespace>/<pod_name>")
def get_pod(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"error": "invalid"}), 400
    try:
        p = k8s_core.read_namespaced_pod(pod_name, namespace)
        return jsonify({
            "name": p.metadata.name,
            "phase": p.status.phase,
            "labels": p.metadata.labels or {},
            "conditions": [{"type": c.type, "status": c.status, "reason": c.reason} for c in (p.status.conditions or [])]
        }), 200
    except ApiException as e:
        if e.status == 404:
            return jsonify({"error": "not found"}), 404
        return jsonify({"error": str(e)}), 500

@app.get("/pods/<namespace>/<pod_name>/ready")
def pod_ready(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"ready": False}), 400
    try:
        p = k8s_core.read_namespaced_pod(pod_name, namespace)
        if p.status.phase != "Running":
            return jsonify({"ready": False, "phase": p.status.phase}), 200
        for c in (p.status.conditions or []):
            if c.type == "ContainersReady" and c.status == "True":
                return jsonify({"ready": True}), 200
        return jsonify({"ready": False}), 200
    except ApiException as e:
        if e.status == 404:
            return jsonify({"ready": False, "phase": "NotFound"}), 200
        return jsonify({"error": str(e)}), 500

@app.patch("/pods/<namespace>/<pod_name>")
def patch_pod(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"error": "invalid"}), 400
    body = request.get_json() or {}
    try:
        k8s_core.patch_namespaced_pod(pod_name, namespace, body)
        return jsonify({"status": "patched"}), 200
    except ApiException as e:
        return jsonify({"error": str(e)}), 500

@app.post("/pods/<namespace>/<pod_name>/exec")
def exec_in_pod(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"error": "invalid"}), 400
    if namespace == "docker":
        return _docker_exec(pod_name, request.get_json() or {})
    data = request.get_json() or {}
    command = data.get("command")
    timeout = int(data.get("timeout", 30))
    if not command:
        return jsonify({"error": "command required"}), 400

    if isinstance(command, str):
        command = [command]
    if not isinstance(command, list) or not all(isinstance(x, str) for x in command):
        return jsonify({"error": "command must be string or list of strings"}), 400

    joined = shlex.join(command)
    wrapped = ['bash', '-c', joined + '; echo EXIT_CODE:$?']
    try:
        resp = stream(
            k8s_core.connect_get_namespaced_pod_exec,
            pod_name, namespace,
            command=wrapped,
            stdout=True, stderr=True, tty=False,
            _preload_content=False
        )
        output = []
        start = time.time()
        while resp.is_open():
            resp.update(timeout=1)
            if resp.peek_stdout():
                try: output.append(resp.read_stdout())
                except Exception: pass
            if resp.peek_stderr():
                try: output.append(resp.read_stderr())
                except Exception: pass
            if time.time() - start > timeout:
                break
        try: resp.close()
        except Exception: pass
        
        combined = ''.join(output)
        exit_code = 0
        for line in combined.splitlines():
            if line.startswith('EXIT_CODE:'):
                try: exit_code = int(line.split(':', 1)[1])
                except Exception: pass
        clean = '\n'.join(l for l in combined.splitlines() if not l.startswith('EXIT_CODE:'))
        return jsonify({"exit_code": exit_code, "output": clean}), 200
    except ApiException as e:
        return jsonify({"error": str(e), "exit_code": -1}), 500

@app.post("/pods/<namespace>/<pod_name>/copy")
def copy_to_pod(namespace, pod_name):
    if not SAFE_NAMESPACE_RE.match(namespace) or not SAFE_POD_NAME_RE.match(pod_name):
        return jsonify({"error": "invalid"}), 400
    if namespace == "docker":
        _d = request.get_json() or {}
        return _docker_copy(pod_name, _d.get("script_name", ""), _d.get("content", ""))
    data = request.get_json() or {}
    script_name = data.get("script_name", "")
    content = data.get("content", "")
    if not script_name or not SAFE_SCRIPT_NAME_RE.match(script_name):
        return jsonify({"error": "invalid script_name"}), 400

    path = f"/tmp/{script_name}"
    try:
        exec_command = ['bash', '-c', f"cat > {shlex.quote(path)} && chmod 0755 {shlex.quote(path)}"]
        resp = stream(
            k8s_core.connect_get_namespaced_pod_exec,
            pod_name, namespace,
            command=exec_command,
            stdin=True, stdout=True, stderr=True,
            tty=False, _preload_content=False
        )
        resp.write_stdin(content.encode("utf-8"))
        resp.close()
        return jsonify({"status": "copied"}), 200
    except ApiException as e:
        return jsonify({"error": str(e)}), 500

def _find_pod_by_session(session_id, expected_user_id, allow_multiplayer=False):
    for ns in ("sandboxes", "sandboxes-privileged"):
        try:
            pods = k8s_core.list_namespaced_pod(ns, label_selector=f"session={session_id}")
            for p in pods.items:
                labels = p.metadata.labels or {}
                if labels.get("user") == expected_user_id:
                    return p, ns
                if allow_multiplayer and labels.get("multiplayer") == "true":
                    return p, ns
        except ApiException as e:
            pass
    return None, None

@sock.route('/terminal/<session_id>')
def terminal_ws(ws, session_id):
    token = request.args.get('token')
    if not token:
        ws.send('Missing token\r\n'); ws.close(); return

    try:
        decoded = pyjwt.decode(token, JWT_SECRET_KEY, algorithms=["HS256"])
    except Exception as e:
        ws.send('Invalid token\r\n'); ws.close(); return

    user_id = decoded.get("user_id") or decoded.get("sub") or decoded.get("identity")
    if not user_id:
        ws.send('Invalid token: no user_id\r\n'); ws.close(); return

    token_session = decoded.get("session_id")
    if token_session != session_id:
        ws.send('Invalid token: session mismatch\r\n'); ws.close(); return

    allow_multiplayer = bool(decoded.get("multiplayer"))
    pod, namespace = _find_pod_by_session(session_id, user_id, allow_multiplayer=allow_multiplayer)
    if not pod:
        _dc = _find_docker_container_by_session(session_id, user_id, allow_multiplayer=allow_multiplayer)
        if _dc is not None:
            return _docker_terminal(ws, _dc, user_id, session_id)
        ws.send('Sandbox not found or access denied\r\n'); ws.close(); return

    is_multiplayer = pod.metadata.name.startswith("mp-")
    tutor_buf = _CmdBuf(user_id, session_id)

    try:
        exec_resp = stream(
            k8s_core.connect_get_namespaced_pod_exec,
            pod.metadata.name, namespace,
            command=["bash", "-c", PF_PREP + "; exec " + " ".join(shlex.quote(x) for x in (["tmux", "attach-session", "-t", "shared"] if is_multiplayer else ["bash", "-i"]))],
            stdin=True, stdout=True, stderr=True, tty=True,
            _preload_content=False
        )
    except Exception as e:
        ws.send(f'Failed to connect: {e}\r\n'); ws.close(); return

    try:
        while exec_resp.is_open():
            # 1. Читаем ответ из терминала и шлем в браузер
            exec_resp.update(timeout=0.01)
            while exec_resp.peek_stdout():
                data = exec_resp.read_stdout()
                if data: ws.send(data)
            while exec_resp.peek_stderr():
                err = exec_resp.read_stderr()
                if err: ws.send(err)

            # 2. Читаем из браузера
            try:
                msg = ws.receive(timeout=0.01)
                if msg is not None:
                    # ПРОВЕРКА НА РЕСАЙЗ
                    if isinstance(msg, str) and msg.startswith('{"type":"resize"'):
                        try:
                            r_data = json.loads(msg)
                            payload = json.dumps({"Height": r_data["rows"], "Width": r_data["cols"]})
                            # Отправляем в канал 4 (K8s exec resize)
                            exec_resp.write_channel(4, payload.encode('utf-8'))
                        except Exception as e:
                            logger.error(f"Resize parse error: {e}")
                    else:
                        # Обычный ввод
                        data = msg if isinstance(msg, bytes) else msg.encode()
                        exec_resp.write_stdin(data)
                        tutor_buf.feed(data)
            except Exception:
                break

    except Exception as e:
        logger.debug("Terminal loop error: %s", e)
    finally:
        try: exec_resp.close()
        except Exception: pass
        try: ws.close()
        except Exception: pass


# ================= Docker / Sysbox backend =================
DOCKER_ENABLED = False
docker_api = None
try:
    docker_api = docker.from_env()
    docker_api.ping()
    DOCKER_ENABLED = True
    logger.info("Docker backend available")
except Exception as e:
    logger.warning("Docker backend not available: %s", e)

SANDBOX_RUNTIME = os.environ.get("SANDBOX_RUNTIME", "sysbox-runc")

# --- PenguinForge: нормальный prompt в тяжёлых песочницах (root) ---
PF_PS1_LINE = 'export PS1="\\[\\e[01;32m\\]sandbox\\[\\e[00m\\]:\\[\\e[01;34m\\]\\w\\[\\e[00m\\]\\$ "'
PF_PREP = (
    "grep -qE 'PS1=.*(admin|sandbox)' ~/.bashrc 2>/dev/null || "
    "printf '%s\\n' '" + PF_PS1_LINE + "' >> ~/.bashrc"
)


def _docker_net_name(session_id):
    return "sbx-" + str(session_id)


def _docker_ensure_network(session_id):
    name = _docker_net_name(session_id)
    try:
        docker_api.networks.get(name)
    except docker.errors.NotFound:
        docker_api.networks.create(name, driver="bridge", internal=True,
                                   labels={"purpose": "sandbox"})
    return name


def _docker_remove_network(session_id):
    try:
        docker_api.networks.get(_docker_net_name(session_id)).remove()
    except Exception:
        pass


def _docker_container(name):
    try:
        return docker_api.containers.get(name)
    except docker.errors.NotFound:
        return None


def _docker_exec(name, data):
    if not DOCKER_ENABLED:
        return jsonify({"error": "docker backend disabled", "exit_code": -1}), 503
    c = _docker_container(name)
    if c is None:
        return jsonify({"error": "container not found", "exit_code": -1}), 404
    command = data.get("command")
    if isinstance(command, str):
        command = [command]
    if not isinstance(command, list) or not all(isinstance(x, str) for x in command):
        return jsonify({"error": "command must be string or list"}), 400
    try:
        res = c.exec_run(cmd=command, demux=False, tty=False)
        out = res.output.decode("utf-8", "replace") if res.output else ""
        return jsonify({"exit_code": res.exit_code, "output": out}), 200
    except Exception as e:
        return jsonify({"error": str(e), "exit_code": -1}), 500


def _docker_copy(name, script_name, content):
    if not DOCKER_ENABLED:
        return jsonify({"error": "docker backend disabled"}), 503
    c = _docker_container(name)
    if c is None:
        return jsonify({"error": "container not found"}), 404
    if not SAFE_SCRIPT_NAME_RE.match(script_name or ""):
        return jsonify({"error": "invalid script_name"}), 400
    try:
        import io, tarfile
        data = (content or "").encode("utf-8")
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w") as tar:
            info = tarfile.TarInfo(name=script_name)
            info.size = len(data)
            info.mode = 0o755
            tar.addfile(info, io.BytesIO(data))
        buf.seek(0)
        c.put_archive("/tmp", buf)
        return jsonify({"status": "copied"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


def _docker_delete(name):
    if not DOCKER_ENABLED:
        return jsonify({"error": "docker backend disabled"}), 503
    c = _docker_container(name)
    if c is None:
        return jsonify({"status": "not_found"}), 404
    session_id = (c.labels or {}).get("session")
    try:
        c.kill()
    except Exception:
        pass
    for _ in range(5):
        try:
            c.remove(force=True)
            break
        except Exception:
            time.sleep(1)
    if session_id:
        _docker_remove_network(session_id)
    return jsonify({"status": "deleted"}), 200


@app.post("/docker/create")
def docker_create():
    if not DOCKER_ENABLED:
        return jsonify({"error": "docker backend disabled"}), 503
    data = request.get_json() or {}
    image = data.get("image")
    session_id = data.get("session_id")
    user_id = data.get("user_id") or ""
    if not image or not session_id:
        return jsonify({"error": "image and session_id required"}), 400
    name = data.get("name") or ("sandbox-" + str(session_id))
    if not SAFE_POD_NAME_RE.match(name):
        return jsonify({"error": "invalid name"}), 400
    command = data.get("command")
    if command is not None and (not isinstance(command, list) or not all(isinstance(x, str) for x in command)):
        return jsonify({"error": "command must be list of strings"}), 400
    extra_labels = data.get("labels") or {}
    labels = {"app": "sandbox", "session": str(session_id), "user": str(user_id)}
    labels.update({str(k): str(v) for k, v in extra_labels.items()})
    mem_mb = int(data.get("mem_limit_mb", 1024))
    cpu = float(data.get("cpu", 1.0))
    # Глобальный лимит тяжёлых песочниц: защита узла от OOM при наплыве.
    # Каждая тяжёлая лаба может занять до 2 ГБ, узел — 4.8 ГБ.
    max_docker = int(os.environ.get("MAX_DOCKER_SANDBOXES", "2"))
    try:
        running = len(docker_api.containers.list(
            filters={"label": "app=sandbox", "status": "running"}))
    except Exception:
        running = 0
    if running >= max_docker:
        logger.warning("docker_create rejected: %s/%s running", running, max_docker)
        return jsonify({
            "error": "Сейчас все тяжёлые песочницы заняты. Попробуйте через пару минут."
        }), 503

    net = _docker_ensure_network(session_id)
    try:
        c = docker_api.containers.create(
            image=image,
            name=name,
            runtime=SANDBOX_RUNTIME,
            network=net,
            command=(command or None),
            labels=labels,
            mem_limit=mem_mb * 1024 * 1024,
            nano_cpus=int(cpu * 1000000000),
            detach=True,
            restart_policy={"Name": "no"},
        )
        c.start()
        return jsonify({"status": "created", "name": name, "session_id": session_id}), 201
    except Exception as e:
        logger.error("docker_create error: %s", e)
        _docker_remove_network(session_id)
        return jsonify({"error": str(e)}), 500
def _find_docker_container_by_session(session_id, expected_user_id, allow_multiplayer=False):
    if not DOCKER_ENABLED:
        return None
    try:
        for c in docker_api.containers.list(all=True, filters={"label": "session=" + str(session_id)}):
            labels = c.labels or {}
            if labels.get("user") == str(expected_user_id):
                return c
            if allow_multiplayer and labels.get("multiplayer") == "true":
                return c
    except Exception as e:
        logger.warning("docker lookup failed: %s", e)
    return None


def _docker_terminal(ws, container, user_id, session_id):
    logger.info("docker terminal start: %s", container.name)
    tutor_buf = _CmdBuf(user_id, session_id)
    is_mp = container.name.startswith("mp-")
    cmd = ["bash", "-c", PF_PREP + "; exec " + " ".join(shlex.quote(x) for x in (["tmux", "attach-session", "-t", "shared"] if is_mp else ["bash", "-i"]))]
    raw = None
    try:
        exec_id = docker_api.api.exec_create(
            container.id, cmd=cmd, stdin=True, stdout=True, stderr=True, tty=True
        )["Id"]
        sock = docker_api.api.exec_start(exec_id, tty=True, detach=False, socket=True, demux=False)
        raw = getattr(sock, "_sock", sock)
        try:
            raw.settimeout(0.05)
        except Exception:
            pass
        while True:
            try:
                chunk = raw.recv(4096)
                if not chunk:
                    break
                try:
                    ws.send(chunk)
                except Exception:
                    break
            except Exception as _e:
                if _e.__class__.__name__ not in ("timeout", "TimeoutError", "BlockingIOError"):
                    logger.warning("docker term recv error: %s", _e)
            try:
                msg = ws.receive(timeout=0.01)
            except Exception:
                break
            if msg is None:
                continue
            if isinstance(msg, str) and msg.startswith('{"type":"resize"'):
                try:
                    rd = json.loads(msg)
                    docker_api.api.exec_resize(exec_id, height=int(rd["rows"]), width=int(rd["cols"]))
                except Exception:
                    pass
            else:
                data = msg if isinstance(msg, bytes) else msg.encode()
                tutor_buf.feed(data)
                try:
                    raw.sendall(data)
                except Exception:
                    break
    except Exception as e:
        logger.warning("docker terminal error: %s", e)
        try:
            ws.send("docker terminal error: %s\r\n" % e)
        except Exception:
            pass
    finally:
        try:
            raw.close()
        except Exception:
            pass
        try:
            ws.close()
        except Exception:
            pass


# =============== конец Docker backend ===============

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5003)
