#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import pathlib
p = pathlib.Path("k8s/base/app.yaml"); s = p.read_text(encoding="utf-8")
s = s.replace('- name: ALLOW_PRIVILEGED_SANDBOXES\n          value: "1"',
              '- name: ALLOW_PRIVILEGED_SANDBOXES\n          value: "0"')
s = s.replace('- name: USE_DOCKER_HEAVY\n          value: "1"',
              '- name: USE_DOCKER_HEAVY\n          value: "0"')
p.write_text(s, encoding="utf-8")
print("safe defaults set in", p)
PY
