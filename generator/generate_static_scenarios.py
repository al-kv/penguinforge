#!/usr/bin/env python3
import subprocess, sys, yaml, shutil, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT / 'generator' / 'static_primitives'
MAIN_PRIMITIVES = ROOT / 'generator' / 'primitives'
COMPOSER = ROOT / 'generator' / 'composer.py'
SCENARIOS_DIR = ROOT / 'backend' / 'scenarios'

level_map = {
    'beginner': 'junior',
    'junior': 'junior',
    'intermediate': 'middle',
    'middle': 'middle',
    'advanced': 'senior',
    'senior': 'senior',
}

# временная папка для бэкапов оригинальных примитивов
backup_dir = Path(tempfile.mkdtemp(prefix='primitive_backup_'))

for yaml_file in sorted(STATIC_DIR.rglob('*.yaml')):
    try:
        with open(yaml_file) as f:
            data = yaml.safe_load(f)
        if not data or 'name' not in data:
            print(f"SKIP {yaml_file}: нет name")
            continue

        name = data['name']
        stype = data.get('type', 'lab')
        level = data.get('level', 'junior')
        level_dir = level_map.get(level, 'junior')

        target_yaml = MAIN_PRIMITIVES / f"{name}.yaml"
        original_exists = target_yaml.exists()

        # сохраняем оригинал, если он есть
        if original_exists:
            shutil.copy2(target_yaml, backup_dir / f"{name}.yaml")
            print(f"BACKUP {name} -> {backup_dir / f'{name}.yaml'}")

        # копируем static YAML в основную папку
        shutil.copy2(yaml_file, target_yaml)

        out_dir = SCENARIOS_DIR / stype / level_dir
        out_dir.mkdir(parents=True, exist_ok=True)

        cmd = [sys.executable, str(COMPOSER), '--primitive', name, '--output', str(out_dir)]
        res = subprocess.run(cmd, capture_output=True, text=True)

        # удаляем временный YAML из основной папки
        target_yaml.unlink(missing_ok=True)

        # восстанавливаем оригинал, если он был
        if original_exists:
            shutil.copy2(backup_dir / f"{name}.yaml", target_yaml)
            print(f"RESTORE {name}")

        if res.returncode != 0:
            print(f"ERROR {name}: {res.stderr}")
        else:
            print(f"OK {name} -> {stype}/{level_dir}")

    except Exception as e:
        print(f"EXCEPTION {yaml_file}: {e}")

print(f"\nБэкапы оригинальных примитивов лежат в: {backup_dir}")
