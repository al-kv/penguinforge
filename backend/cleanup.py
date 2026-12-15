#!/usr/bin/env python3
import os, sys
from kubernetes import client, config
from kubernetes.client.rest import ApiException
from datetime import datetime, timezone, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from models import UserSandbox

DATABASE_URL = os.environ.get('DATABASE_URL')
if not DATABASE_URL:
    print("DATABASE_URL is not set", file=sys.stderr)
    sys.exit(1)

def main():
    # Инициализация Kubernetes
    try:
        if 'KUBERNETES_SERVICE_HOST' in os.environ:
            config.load_incluster_config()
        else:
            config.load_kube_config()
    except Exception:
        config.load_kube_config()
    v1 = client.CoreV1Api()

    engine = create_engine(DATABASE_URL)
    Session = sessionmaker(bind=engine)
    session = Session()
    now = datetime.utcnow()  # naive UTC — согласовано с UserSandbox.expires_at

    # 1. Удаление по БД (используем namespace из записи)
    expired = session.query(UserSandbox).filter(UserSandbox.expires_at < now).all()
    for s in expired:
        try:
            v1.delete_namespaced_pod(s.container_id, s.namespace or "sandboxes")
        except ApiException as e:
            if e.status != 404:
                print(f"Error deleting {s.container_id}: {e}")
        session.delete(s)
    session.commit()
    print(f"DB cleanup: removed {len(expired)} sandboxes.")

    # 2. Удаление завершённых подов в обоих namespace
    namespaces = ["sandboxes", "sandboxes-privileged"]
    for ns in namespaces:
        try:
            pods = v1.list_namespaced_pod(ns)
            for pod in pods.items:
                phase = pod.status.phase
                if phase in ("Succeeded", "Failed", "Unknown", "Error"):
                    try:
                        v1.delete_namespaced_pod(pod.metadata.name, ns)
                        print(f"Deleted {phase} pod {pod.metadata.name} in {ns}")
                    except ApiException as e:
                        if e.status != 404:
                            print(f"Error deleting {pod.metadata.name}: {e}")
        except ApiException as e:
            print(f"Error listing pods in {ns}: {e}")

        # 3. Удаление «сирот» — подов старше 2 часов
        MAX_AGE = timedelta(hours=2)
        try:
            pods = v1.list_namespaced_pod(ns)
            for pod in pods.items:
                if pod.metadata.name.startswith('sandbox-warm-pool'):
                    continue
                created = pod.metadata.creation_timestamp
                if getattr(created, 'tzinfo', None) is not None:
                    created = created.replace(tzinfo=None)
                age = now - created
                if age > MAX_AGE and pod.status.phase == 'Running':
                    sandbox = session.query(UserSandbox).filter_by(container_id=pod.metadata.name).first()
                    if not sandbox:
                        try:
                            v1.delete_namespaced_pod(pod.metadata.name, ns)
                            print(f"Deleted orphaned pod {pod.metadata.name} (age {age})")
                        except ApiException as e:
                            if e.status != 404:
                                print(f"Error deleting orphaned {pod.metadata.name}: {e}")
        except ApiException as e:
            print(f"Error listing pods for orphan cleanup in {ns}: {e}")

    session.close()

if __name__ == "__main__":
    main()
