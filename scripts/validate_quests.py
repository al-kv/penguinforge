#!/usr/bin/env python3
"""Round-trip валидатор квестов из incident_quests: break->check(FAIL)->fix->check(PASS)."""
import argparse, json, os, shutil, subprocess, sys, tempfile

IMAGE = os.environ.get('SANDBOX_IMAGE', 'linux-mastery-sandbox:stable')

# Зеркалим прод: скрипты/моки в /tmp, запуск оттуда (copy_script_to_pod -> /tmp).
RUNNER = r'''
set +e
mkdir -p /home/sandbox /tmp
cp /scenario/*.sh /tmp/ 2>/dev/null || true
cp /scenario/*.py /tmp/ 2>/dev/null || true
cd /home/sandbox
S=0; B=0; F=0; Z=0; HF=0; HS=0
[ -f /tmp/setup.sh ] && { bash /tmp/setup.sh >/tmp/setup.log 2>&1; S=$?; }
[ -f /tmp/break.sh ] && { bash /tmp/break.sh >/tmp/break.log 2>&1; B=$?; }
bash /tmp/check.sh >/tmp/check1.log 2>&1; C1=$?
[ -f /tmp/fix.sh ]   && { HF=1; bash /tmp/fix.sh   >/tmp/fix.log   2>&1; F=$?; }
[ -f /tmp/solve.sh ] && { HS=1; bash /tmp/solve.sh >/tmp/solve.log 2>&1; Z=$?; }
if [ $HF -eq 1 ] || [ $HS -eq 1 ]; then
  bash /tmp/check.sh >/tmp/check2.log 2>&1; C2=$?
else
  C2=0
fi
echo "RESULT:$S:$B:$C1:$F:$Z:$C2:$HF:$HS"
'''

HEAVY_TYPES = ('docker', 'k8s', 'terraform')
HEAVY_MARKERS = ('systemctl', 'iptables', 'kubectl', 'docker ', 'terraform ')


def guard():
    mi = {}
    try:
        with open('/proc/meminfo') as f:
            for line in f:
                if ':' in line:
                    k, v = line.split(':', 1)
                    mi[k] = int(v.split()[0])
    except Exception:
        pass
    avail_mb = mi.get('MemAvailable', 4 * 1024 * 1024) // 1024
    free_gb = shutil.disk_usage('/').free / 1e9
    if avail_mb < 800 or free_gb < 3:
        print(f"СТОП: мало ресурсов (RAM {avail_mb}MB, диск {free_gb:.1f}GB)")
        sys.exit(2)


def load_quests(path):
    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    return data if isinstance(data, list) else []


def is_heavy(q):
    scripts = q.get('scripts') or {}
    if q.get('sandbox_type') in HEAVY_TYPES:
        return True
    if str(q.get('requires_systemd', '')).lower() in ('true', '1'):
        return True
    if q.get('required_capabilities'):
        return True
    blob = ' '.join(str(v) for v in scripts.values()).lower()
    return any(m in blob for m in HEAVY_MARKERS)


def run(scripts, outdir):
    for name, content in scripts.items():
        if not isinstance(name, str) or '/' in name or name.startswith('.'):
            continue
        with open(os.path.join(outdir, name), 'w') as f:
            f.write(str(content))
    cmd = ['docker', 'run', '--rm', '--user', '0', '--memory=512m',
           '--memory-swap=512m', '--cpus=1', '--network', 'none', '-v', f'{outdir}:/scenario:ro',
           '--entrypoint', 'bash', IMAGE, '-c', RUNNER]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    for line in p.stdout.splitlines():
        if line.startswith('RESULT:'):
            return [int(x) for x in line.split(':')[1:]]
    return None


def classify(r):
    S, B, C1, F, Z, C2, HF, HS = r
    has_fix = bool(HF or HS)
    if S != 0 or B != 0:
        return 'ENV', 'не удалось создать/сломать (нет инструмента или сети)'
    if C1 == 0:
        return 'REAL', 'check проходит ДО решения'
    if has_fix and ((HF and F != 0) or (HS and Z != 0)):
        return 'ENV', 'эталонное решение не применилось'
    if has_fix and C2 != 0:
        return 'REAL', 'после решения check падает'
    return 'OK', ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default=os.environ.get('QUESTS_JSON', ''))
    ap.add_argument('--image', default=IMAGE)
    ap.add_argument('--only', default='')
    ap.add_argument('--skip-heavy', action='store_true', default=True)
    a = ap.parse_args()
    if not a.input:
        print("Укажите --input <quests.json>"); sys.exit(2)
    quests = load_quests(a.input)
    only = {s.strip() for s in a.only.split(',') if s.strip()}
    if only:
        quests = [q for q in quests if q.get('id') in only or q.get('title') in only]

    ok, real, env, skip = [], [], [], []
    for q in quests:
        qid, title = q.get('id', '?'), q.get('title', '?')
        scripts = q.get('scripts') or {}
        if not scripts.get('check.sh'):
            skip.append((qid, 'нет check.sh')); print('SKIP', qid, title, '— нет check.sh'); continue
        if a.skip_heavy and is_heavy(q):
            skip.append((qid, 'тяжёлый')); print('SKIP', qid, title, '— тяжёлый'); continue
        guard()
        d = tempfile.mkdtemp(prefix=f'q-{qid[:8]}-')
        try:
            r = run(scripts, d)
        finally:
            shutil.rmtree(d, ignore_errors=True)
        if not r:
            env.append((qid, 'контейнер не ответил')); print('ENV ', qid, title, '— контейнер не ответил'); continue
        status, reason = classify(r)
        (ok if status == 'OK' else real if status == 'REAL' else env).append((qid, reason))
        print(f'{status:<4} {qid}  {title}  {reason}' if reason else f'{status:<4} {qid}  {title}')

    print('\n===== ИТОГ =====')
    print(f"OK: {len(ok)}   REAL(баг): {len(real)}   ENV(среда): {len(env)}   SKIP: {len(skip)}")
    for qid, reason in real:
        print(f"  REAL {qid}: {reason}")
    sys.exit(1 if real else 0)


if __name__ == '__main__':
    main()
