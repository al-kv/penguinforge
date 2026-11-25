#!/usr/bin/env python3
import os
import yaml

PRIMITIVES_DIR = os.path.join(os.path.dirname(__file__), 'primitives')

DEFAULTS = {
    'required_capabilities': [],
    'privileged': False,
    'requires_systemd': False
}

for fname in sorted(os.listdir(PRIMITIVES_DIR)):
    if not fname.endswith('.yaml'):
        continue
    path = os.path.join(PRIMITIVES_DIR, fname)
    with open(path, 'r') as f:
        data = yaml.safe_load(f)
    
    changed = False
    for key, default in DEFAULTS.items():
        if key not in data:
            data[key] = default
            changed = True
    
    if changed:
        with open(path, 'w') as f:
            yaml.dump(data, f, allow_unicode=True, default_flow_style=False, sort_keys=False)
        print(f'Updated: {fname}')
