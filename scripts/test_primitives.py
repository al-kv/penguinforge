#!/usr/bin/env python3
"""Round-trip self-test примитивов с разделением: REAL (баг сценария) vs ENV (нет инструмента)."""
import argparse, os, shutil, subprocess, sys, tempfile
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, 'generator'))
import yaml, composer
IMAGE = os.environ.get('SANDBOX_IMAGE', 'linux-mastery-sandbox:stable')
ALLOW_HEAVY = os.environ.get('ALLOW_HEAVY', '0') == '1'

RUNNER = r'''
mkdir -p /home/sandbox && cd /home/sandbox
S=0; B=0; F=0; Z=0; HF=0; HS=0
if [ -f /scenario/setup.sh ]; then bash /scenario/setup.sh >/tmp/setup.log 2>&1 || S=$?; fi
if [ -f /scenario/break.sh ]; then bash /scenario/break.sh >/tmp/break.log 2>&1 || B=$?; fi
bash /scenario/check.sh >/tmp/check1.log 2>&1; C1=$?
if [ -f /scenario/fix.sh ]; then HF=1; bash /scenario/fix.sh >/tmp/fix.log 2>&1 || F=$?; fi
if [ -f /scenario/solve.sh ]; then HS=1; bash /scenario/solve.sh >/tmp/solve.log 2>&1 || Z=$?; fi
bash /scenario/check.sh >/tmp/check2.log 2>&1; C2=$?
echo "RESULT:$S:$B:$C1:$F:$Z:$C2:$HF:$HS"
'''

def guard():
    mi = {}
    try:
        with open('/proc/meminfo') as f:
            for line in f:
                if ':' in line:
                    k, v = line.split(':', 1); mi[k] = int(v.split()[0])
    except Exception:
        pass
    avail_mb = mi.get('MemAvailable', 4096*1024)//1024
    free_gb = shutil.disk_usage('/').free/1e9
    if avail_mb < 800 or free_gb < 3:
        print(f"СТОП: мало ресурсов (RAM {avail_mb}MB, диск {free_gb:.1f}GB)"); sys.exit(2)

def is_heavy(p):
    if ALLOW_HEAVY:
        return False
    return bool(p.get('requires_systemd') or p.get('privileged') or p.get('required_capabilities')
                or p.get('sandbox_type') in ('docker','k8s','terraform'))

def run(name, outdir):
    guard()
    cmd = ['docker','run','--rm','--user','0'] + (['--privileged'] if ALLOW_HEAVY else []) + ['--memory=512m','--memory-swap=512m','--cpus=1', '--network', 'none',
           '-v', f'{outdir}:/scenario:ro', '--entrypoint','bash', IMAGE, '-c', RUNNER]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    for line in p.stdout.splitlines():
        if line.startswith('RESULT:'):
            return [int(x) for x in line.split(':')[1:]]
    return None

def classify(r):
    S,B,C1,F,Z,C2,HF,HS = r
    has_fix = bool(HF or HS)
    if S != 0 or B != 0: return 'ENV', 'не удалось создать/сломать (нет инструмента)'
    if C1 == 0: return 'REAL', 'check проходит ДО решения'
    if has_fix and ((HF and F != 0) or (HS and Z != 0)): return 'ENV', 'эталонное решение не применилось'
    if has_fix and C2 != 0: return 'REAL', 'после решения check падает'
    return 'OK', ''

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--primitives', default='')
    ap.add_argument('--runs', type=int, default=1)
    a = ap.parse_args()
    names = [n.strip() for n in a.primitives.split(',')] if a.primitives else \
            [f[:-5] for f in sorted(os.listdir(os.path.join(REPO,'generator','primitives'))) if f.endswith('.yaml')]
    ok, real, env, skip = [], [], [], []
    for name in names:
        try: prim = composer.load_primitive(name)
        except Exception as e:
            real.append((name, f'load: {e}')); print('REAL', name, e); continue
        if is_heavy(prim): skip.append(name); continue
        results = []
        for _ in range(a.runs):
            d = tempfile.mkdtemp(prefix=f'p-{name}-')
            try:
                try:
                    composer.generate_multi_scenario([name], d)
                except ValueError as _e:
                    results.append(('ENV', f'blocked: {_e}')); break
                r = run(name, os.path.join(d,'scenario'))
            finally:
                shutil.rmtree(d, ignore_errors=True)
            if not r:
                results.append(('ENV','контейнер не ответил')); break
            results.append(classify(r))
        bad = [x for x in results if x[0]=='REAL']
        envs = [x for x in results if x[0]=='ENV']
        if bad: real.append((name, bad[0][1])); print('REAL ', name, '—', bad[0][1])
        elif envs: env.append((name, envs[0][1]))
        else: ok.append(name); print('OK   ', name)
    print('\n===== ИТОГ =====')
    print(f"OK: {len(ok)}   REAL(баг): {len(real)}   ENV(нет инструмента): {len(env)}   SKIP(тяжёлые): {len(skip)}")
    for n,s in real: print(f"  REAL {n}: {s}")
    sys.exit(1 if real else 0)

if __name__ == '__main__':
    main()
