"""RQ задачи — выполняются в отдельном worker-процессе.

ВАЖНО: этот файл импортируется и backend'ом, и worker'ом.
Реальные таски оборачиваются в app.app_context(), чтобы работали db.session и модели.
"""
import logging
import os
import time
import uuid

logger = logging.getLogger(__name__)


def noop_test(payload: str = "") -> dict:
    """Пустышка для проверки, что worker берёт задачи."""
    logger.info("noop_test: получен payload=%r", payload)
    time.sleep(1)
    return {"echo": payload, "ok": True}


def create_sandbox_task(user_id: str, scenario_type: str, scenario_name: str = None) -> dict:
    """Создаёт песочницу (lab/chaos/free) в фоне.

    Возвращает dict с session_id и метаданными, который потом отдаётся студенту.

    НЕ поддерживает: rws, weak_themes — они идут через старый /create.
    """
    # Импорты внутри функции — не грузим Flask app при импорте файла worker'ом
    from datetime import datetime, timedelta
    import requests

    from app import app
    from extensions import db
    from models import User, UserSandbox
    from routes.sandbox import (
        find_scenario_dir, sc_create_pod, sc_delete_pod,
        wait_for_pod_ready, wait_for_docker_daemon_ready,
        wait_for_k3s_ready, copy_script_to_pod, exec_in_pod,
        _internal_headers, read_file, _get_pool_pod,
        logger as sandbox_logger,
    )

    with app.app_context():
        logger.info("create_sandbox_task start: user=%s type=%s scenario=%s",
                    user_id, scenario_type, scenario_name)

        # 1) Проверка пользователя
        user = db.session.get(User, user_id)
        if not user:
            raise ValueError(f"User {user_id} not found")

        # 2) Лимит активных песочниц
        MAX_ACTIVE = 3
        active_count = UserSandbox.query.filter(
            UserSandbox.user_id == user_id,
            UserSandbox.expires_at > datetime.utcnow()
        ).count()
        if active_count >= MAX_ACTIVE:
            raise RuntimeError("Достигнут лимит активных песочниц")

        # 3) Определяем образ по сценарию
        image = "linux-mastery-sandbox:stable"
        scenario_dir = None
        dns_config = {}
        cka_mode = False
        docker_mode = False

        if scenario_type in ('lab', 'chaos'):
            scenario_dir = find_scenario_dir(scenario_type, scenario_name)
            if not scenario_dir:
                raise ValueError(f"Scenario {scenario_name} not found")
            folder_name = scenario_dir.name

            # sandbox_type из metadata.yaml
            meta_sandbox_type = None
            meta_path = scenario_dir / 'metadata.yaml'
            if meta_path.exists():
                try:
                    import yaml as _yaml
                    meta = _yaml.safe_load(meta_path.read_text()) or {}
                    meta_sandbox_type = meta.get('sandbox_type')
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

        # net_admin: сценарии с iptables требуют CAP_NET_ADMIN
        net_admin_mode = False
        if scenario_dir:
            try:
                for _fn in ('setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'solve.sh'):
                    _p = scenario_dir / _fn
                    if _p.exists() and 'iptables' in _p.read_text(errors='ignore'):
                        net_admin_mode = True
                        break
            except Exception:
                pass

        # 4) Security context и команда
        if cka_mode:
            sec_ctx = {"privileged": True, "runAsUser": 0}
            pod_command = None
            docker_mem_limit = "1024Mi"
            docker_mem_request = "256Mi"
        elif docker_mode:
            sec_ctx = {"privileged": True, "runAsUser": 0}
            pod_command = None
            docker_mem_limit = "2048Mi"
            docker_mem_request = "512Mi"
        else:
            sec_ctx = {"runAsUser": 0}
            pod_command = ["bash", "-c", "while true; do sleep 3600; done"]
            docker_mem_limit = "1024Mi"
            docker_mem_request = "256Mi"
            if net_admin_mode:
                sec_ctx["capabilities"] = {"add": ["NET_ADMIN", "NET_RAW"]}

        session_id = str(uuid.uuid4())
        pod_name = f"sandbox-{session_id}"

        sandbox_namespace = "sandboxes"
        service_account_name = "sandbox-sa"
        if cka_mode or docker_mode or net_admin_mode:
            sandbox_namespace = "sandboxes-privileged"
            service_account_name = "privileged-sandbox-sa"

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
                        "limits": {"cpu": "800m", "memory": docker_mem_limit},
                        "requests": {"cpu": "200m", "memory": docker_mem_request}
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
                    "hostPath": {"path": "/sys/fs/cgroup", "type": "Directory"}
                }] if cka_mode else [],
                "restartPolicy": "Never"
            }
        }

        # 5) Создание pod (сначала warm pool)
        use_pool = (image == "linux-mastery-sandbox:stable")
        pool_pod = _get_pool_pod(session_id, user_id) if use_pool else None

        if pool_pod:
            pod_name = pool_pod
            logger.info("Using pre-warmed pod %s", pod_name)
        else:
            try:
                r = sc_create_pod(sandbox_namespace, pod_manifest)
                if r.status_code != 201:
                    raise RuntimeError(f"Failed to create pod: {r.text}")
            except Exception as e:
                raise RuntimeError(f"Failed to create pod: {e}")

            if not wait_for_pod_ready(pod_name, sandbox_namespace):
                sc_delete_pod(sandbox_namespace, pod_name)
                raise RuntimeError("Pod did not become ready")

        # 6) Docker daemon — если нужно
        if docker_mode:
            if not wait_for_docker_daemon_ready(pod_name, sandbox_namespace, timeout=120):
                sc_delete_pod(sandbox_namespace, pod_name)
                raise RuntimeError("Docker daemon not ready in pod")

        # 7) Скрипты
        if cka_mode:
            # CKA-сценарии ждут k3s внутри
            if not wait_for_k3s_ready(pod_name, sandbox_namespace, timeout=300):
                sc_delete_pod(sandbox_namespace, pod_name)
                raise RuntimeError("K3s not ready in CKA pod")
            script_name = 'break.sh' if scenario_type == 'chaos' else 'setup.sh'
            script_path = scenario_dir / script_name if scenario_dir else None
            if script_path and script_path.exists():
                content = script_path.read_text()
                if copy_script_to_pod(pod_name, sandbox_namespace, script_name, content, cka_mode=True):
                    exec_in_pod(pod_name, sandbox_namespace, [f'/tmp/{script_name}'], timeout=180)
        else:
            if scenario_type in ('lab', 'chaos'):
                def copy_script(sn):
                    sp = scenario_dir / sn
                    if not sp.exists():
                        return False
                    return copy_script_to_pod(pod_name, sandbox_namespace, sn, sp.read_text())

                if scenario_type == 'chaos':
                    if not copy_script('break.sh'):
                        sc_delete_pod(sandbox_namespace, pod_name)
                        raise RuntimeError("break.sh missing")
                    exec_in_pod(pod_name, sandbox_namespace, ['/tmp/break.sh'], timeout=180)
                elif scenario_type == 'lab':
                    if copy_script('setup.sh'):
                        exec_in_pod(pod_name, sandbox_namespace, ['/tmp/setup.sh'])

                if not copy_script('check.sh'):
                    sc_delete_pod(sandbox_namespace, pod_name)
                    raise RuntimeError("check.sh missing")

        # 8) Запись в БД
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
        db.session.commit()

        # 9) AI-тьютор: отправить описание
        try:
            if scenario_dir:
                desc = read_file(scenario_dir / 'description.md') or f"Задание: {scenario_name}"
            else:
                desc = "Свободная практика – выполняйте любые команды."
            requests.post(
                "http://ai-tutor:5002/init-task",
                json={"user_id": user_id, "sandbox_id": session_id, "task_description": desc},
                headers=_internal_headers(),
                timeout=3
            )
        except Exception as e:
            logger.warning("Failed to send task to ai-tutor: %s", e)

        logger.info("create_sandbox_task done: session=%s pod=%s", session_id, pod_name)

        return {
            "status": "success",
            "session_id": session_id,
            "ws_url": f"wss://penguinforge.ru/terminal/{session_id}",
            "expires_at": expires_at.isoformat(),
            "message": "Sandbox создан!",
        }



def create_multiplayer_task(user_id: str, scenario_type: str,
                             scenario_name: str = None,
                             weak_themes: bool = False,
                             max_players: int = 4) -> dict:
    """Async создание multiplayer-комнаты.

    Обёртка над синхронным create_multiplayer_pod + запись в БД.
    Возвращает dict для клиента: room + ws_url.
    """
    import uuid
    from datetime import datetime, timedelta

    from app import app
    from extensions import db
    from models import MultiplayerRoom, MultiplayerParticipant
    from routes.sandbox import create_multiplayer_pod

    with app.app_context():
        logger.info("create_multiplayer_task start: user=%s type=%s scenario=%s",
                    user_id, scenario_type, scenario_name)

        # 1. Создать pod через существующую функцию (синхронная, но внутри worker'а — ок)
        result = create_multiplayer_pod(
            user_id=user_id,
            scenario_type=scenario_type,
            scenario_name=scenario_name,
            weak_themes=weak_themes,
        )
        session_id = result["session_id"]

        # 2. Запись в БД
        room_id = str(uuid.uuid4())
        room = MultiplayerRoom(
            room_id=room_id,
            sandbox_session_id=session_id,
            created_by=user_id,
            scenario_type=scenario_type,
            scenario_name=scenario_name,
            weak_themes=weak_themes,
            max_players=max_players,
            leader_id=user_id,
            status='active',
            expires_at=datetime.utcnow() + timedelta(hours=2),
        )
        db.session.add(room)
        db.session.flush()
        db.session.add(MultiplayerParticipant(room_id=room_id, user_id=user_id))
        db.session.commit()

        logger.info("create_multiplayer_task done: room=%s session=%s",
                    room_id, session_id)

        return {
            **room.to_dict(),
            "ws_url": f"wss://penguinforge.ru/terminal/{session_id}",
            "message": "Комната создана. Поделитесь room_id для приглашения.",
        }

