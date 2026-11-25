#!/usr/bin/env python3
"""
Валидатор сценариев.
Читает metadata.yaml, выбирает образ и securityContext,
создаёт под, выполняет проверку (lab/chaos) и возвращает результат.
"""
import os, sys, time, yaml
from kubernetes import client, config
from kubernetes.client.rest import ApiException
from kubernetes.stream import stream
import re

DANGEROUS_PATTERNS = [
    r"rm\s+-rf\s+/\s*$",
    r"curl[^\n]*\|\s*sh",
    r"wget[^\n]*\|\s*sh",
    r"nsenter",
    r"mount\s+/\s*$",
    r"hostPath",
]

def validate_script(content):
    for pattern in DANGEROUS_PATTERNS:
        if re.search(pattern, content, re.IGNORECASE):
            return False, f"Blocked dangerous pattern: {pattern}"
    return True, "OK"

SCENARIO_DIR = sys.argv[1] if len(sys.argv) > 1 else None
if not SCENARIO_DIR:
    print("Укажите путь к папке сценария")
    sys.exit(1)

try:
    config.load_incluster_config()
except Exception:
    config.load_kube_config()

k8s_core = client.CoreV1Api()
NAMESPACE = "scenario-ci"

def exec_in_pod(pod_name, command, timeout=60):
    wrapped = ['bash', '-c', command + '; echo EXIT_CODE:$?']
    try:
        resp = stream(
            k8s_core.connect_get_namespaced_pod_exec,
            pod_name, NAMESPACE,
            command=wrapped,
            stdout=True, stderr=True, tty=False,
            _preload_content=False
        )
        output = ""
        start = time.time()
        while resp.is_open():
            resp.update(timeout=1)
            if resp.peek_stdout():
                output += resp.read_stdout()
            if resp.peek_stderr():
                output += resp.read_stderr()
            if time.time() - start > timeout:
                break
        resp.close()
        exit_code = 0
        for line in output.splitlines():
            if line.startswith('EXIT_CODE:'):
                try:
                    exit_code = int(line.split(':')[1])
                except:
                    pass
        clean = '\n'.join(l for l in output.splitlines() if not l.startswith('EXIT_CODE:'))
        return exit_code, clean
    except ApiException as e:
        return -1, str(e)

def copy_file_to_pod(pod_name, local_path, remote_path):
    with open(local_path, 'r') as f:
        content = f.read()
    valid, msg = validate_script(content)
    if not valid:
        print(f"Ошибка безопасности: {msg}")
        return False
    exec_command = ['bash', '-c', f'cat > {remote_path} && chmod +x {remote_path}']
    try:
        resp = stream(
            k8s_core.connect_get_namespaced_pod_exec,
            pod_name, NAMESPACE,
            command=exec_command,
            stdin=True, stdout=True, stderr=True,
            tty=False, _preload_content=False
        )
        resp.write_stdin(content.encode('utf-8'))
        resp.close()
        return True
    except ApiException as e:
        print(f"Ошибка копирования {local_path}: {e}")
        return False

def load_metadata(scenario_path):
    meta_path = os.path.join(scenario_path, 'metadata.yaml')
    if os.path.exists(meta_path):
        with open(meta_path) as f:
            return yaml.safe_load(f)
    return {}

def cleanup(pod_name):
    """Удалить pod. Если graceful не сработал — force delete."""
    try:
        k8s_core.delete_namespaced_pod(pod_name, NAMESPACE)
        print(f"Deleted pod {pod_name}")
    except ApiException as e:
        if e.status == 404:
            return  # уже удалён — ок
        print(f"Graceful delete failed for {pod_name}: {e}")
        # Пробуем force delete (актуально для Unknown/Terminating)
        try:
            k8s_core.delete_namespaced_pod(
                pod_name, NAMESPACE,
                grace_period_seconds=0,
                body=client.V1DeleteOptions(grace_period_seconds=0),
            )
            print(f"Force-deleted pod {pod_name}")
        except Exception as e2:
            print(f"Force delete ALSO failed: {e2}")

def run_validation(scenario_path):
    metadata = load_metadata(scenario_path)
    sandbox_type = metadata.get('sandbox_type')
    requires_systemd = metadata.get('requires_systemd', False)
    privileged = metadata.get('privileged', False)
    caps = metadata.get('required_capabilities', [])

    if sandbox_type == 'k8s':
        image = "linux-mastery-sandbox-cka:stable"
        privileged = True
    elif sandbox_type == 'docker':
        image = "linux-mastery-sandbox-docker:stable"
        privileged = True
    elif sandbox_type == 'terraform':
        image = "linux-mastery-sandbox-terraform:stable"
    elif requires_systemd:
        image = "linux-mastery-sandbox-systemd:stable"
        privileged = True
        if 'SYS_ADMIN' not in caps:
            caps.append('SYS_ADMIN')
    else:
        image = "linux-mastery-sandbox:stable"

    pod_name = f"ci-sandbox-{int(time.time())}"
    print(f"Запуск пода {pod_name} с образом {image}")

    sec_ctx = {}
    if privileged:
        sec_ctx["privileged"] = True
        sec_ctx["runAsUser"] = 0   # добавить
    else:
        sec_ctx["runAsUser"] = 0
        # capabilities не нужны, если root

    # === НАЧАЛО: добавлено для systemd ===
    if requires_systemd:
        sec_ctx["capabilities"] = {"add": ["SYS_ADMIN"]}
        pod_manifest_spec_extra = {"hostPID": True}
    else:
        pod_manifest_spec_extra = {}
    # === КОНЕЦ: добавлено для systemd ===
    if requires_systemd:
        command = ["/sbin/init"]
    elif sandbox_type == 'k8s':
        # Для CKA-пода запускаем встроенный k3s через start-k3s.sh
        command = ["/usr/local/bin/start-k3s.sh"]
    else:
        command = ["bash", "-c", "while true; do sleep 3600; done"]

    container = {
        "name": "sandbox",
        "image": image,
        "imagePullPolicy": "Never",
        "securityContext": sec_ctx,
    }
    if command is not None:
        container["command"] = command

    pod_manifest = {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {"name": pod_name, "namespace": NAMESPACE,
                     "labels": {"app": "scenario-ci"}},
        "spec": {
            "containers": [container],
            "restartPolicy": "Never",
            "automountServiceAccountToken": False,
            "enableServiceLinks": False,
            **pod_manifest_spec_extra
        }
    }

    if requires_systemd:
        pod_manifest["spec"]["containers"][0]["volumeMounts"] = [
            {"name": "cgroup", "mountPath": "/sys/fs/cgroup", "readOnly": False}
        ]
        pod_manifest["spec"]["volumes"] = [
            {"name": "cgroup", "hostPath": {"path": "/sys/fs/cgroup", "type": "Directory"}}
        ]
        pod_manifest["spec"]["automountServiceAccountToken"] = False

    try:
        k8s_core.create_namespaced_pod(NAMESPACE, pod_manifest)
    except ApiException as e:
        print(f"Ошибка создания пода: {e}")
        return False

    start = time.time()
    while time.time() - start < 180:
        pod = k8s_core.read_namespaced_pod(pod_name, NAMESPACE)
        if pod.status.phase == 'Running':
            break
        time.sleep(2)
    else:
        print("Под не запустился за 180с")
        cleanup(pod_name)
        return False

    if requires_systemd:
        print("Ожидание запуска systemd...")
        time.sleep(10)
        for attempt in range(12):
            rc, out = exec_in_pod(pod_name, 'systemctl is-system-running', timeout=10)
            if rc == 0:
                print("Systemd работает")
                break
            time.sleep(5)
        else:
            print("Systemd не запустился, продолжаем...")

    # === НАЧАЛО: добавлено для k8s ===
    if sandbox_type == 'k8s':
        print("Ожидание готовности k3s...")
        start = time.time()
        while time.time() - start < 600:
            rc, out = exec_in_pod(pod_name, 'k3s kubectl get --raw /readyz', timeout=30)
            if rc == 0:
                print("k3s API готов")
                break
            time.sleep(5)
        else:
            print("k3s API не стал ready за 300с")
    # === КОНЕЦ: добавлено для k8s ===

    if sandbox_type == 'docker':
        print("Запуск Docker daemon...")
        rc, out = exec_in_pod(pod_name, 'start-docker.sh', timeout=30)
        print(f"[Docker] start-docker.sh exit={rc}")

    is_lab = not os.path.exists(os.path.join(scenario_path, 'break.sh'))
    setup_script = os.path.join(scenario_path, 'setup.sh')
    check_script = os.path.join(scenario_path, 'check.sh')
    break_script = os.path.join(scenario_path, 'break.sh')

    target_dir = "/home/sandbox"
    if is_lab:
        if not os.path.exists(setup_script) or not os.path.exists(check_script):
            print("Отсутствуют setup.sh или check.sh для lab")
            cleanup(pod_name)
            return False
        copy_file_to_pod(pod_name, setup_script, f'{target_dir}/setup.sh')
        copy_file_to_pod(pod_name, check_script, f'{target_dir}/check.sh')
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/setup.sh', timeout=300)
        print(f"[Lab] setup.sh exit={exit_code}")
        if os.path.exists(os.path.join(scenario_path, 'solve.sh')):
            copy_file_to_pod(pod_name, os.path.join(scenario_path, 'solve.sh'), f'{target_dir}/solve.sh')
            exit_code, output = exec_in_pod(pod_name, f'{target_dir}/solve.sh', timeout=300)
            print(f"[Lab] solve.sh exit={exit_code}")
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/check.sh', timeout=300)
        if exit_code == 0:
            print("[Lab] Позитивный тест пройден")
            cleanup(pod_name)
            return True
        else:
            print(f"[Lab] ОШИБКА: check.sh вернул {exit_code}\n{output}")
            cleanup(pod_name)
            return False
    else:
        if not os.path.exists(break_script) or not os.path.exists(check_script):
            print("Отсутствуют break.sh или check.sh для chaos")
            cleanup(pod_name)
            return False
        copy_file_to_pod(pod_name, break_script, f'{target_dir}/break.sh')
        copy_file_to_pod(pod_name, check_script, f'{target_dir}/check.sh')
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/break.sh', timeout=300)
        print(f"[Негативный] break.sh exit={exit_code}")
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/check.sh', timeout=300)
        if exit_code == 0:
            print(f"[Негативный] ОШИБКА: check.sh должен был упасть, но вернул 0\n{output}")
            cleanup(pod_name)
            return False
        print(f"[Негативный] Пройден (check.sh вернул {exit_code})")

        fix_script = os.path.join(scenario_path, 'fix.sh')
        if not os.path.exists(fix_script):
            print("fix.sh отсутствует")
            cleanup(pod_name)
            return False
        copy_file_to_pod(pod_name, fix_script, f'{target_dir}/fix.sh')
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/fix.sh', timeout=300)
        print(f"[Позитивный] fix.sh exit={exit_code}")
        exit_code, output = exec_in_pod(pod_name, f'{target_dir}/check.sh', timeout=300)
        if exit_code != 0:
            print(f"[Позитивный] ОШИБКА: check.sh должен был вернуть 0, но вернул {exit_code}\n{output}")
            cleanup(pod_name)
            return False
        print("[Позитивный] Пройден")
        cleanup(pod_name)
        return True

if __name__ == '__main__':
    result = run_validation(SCENARIO_DIR)
    sys.exit(0 if result else 1)
