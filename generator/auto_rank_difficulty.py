#!/usr/bin/env python3
"""
Auto-assign difficulty_rank (1-5) to all static_primitives YAML files.

Ranking rules (heuristic, review manually after run):
  5 = Boss      → flagship scenarios
  4 = Hard      → all *_investigation + все senior
  3 = Medium    → middle по умолчанию
  2 = Easy+     → bash-скрипты, juniors с pipeline, простые chaos
  1 = Easy      → одношаговые тривиальные (touch, cat, view_*, df, du)

Idempotent: если difficulty_rank уже есть — перезаписывает.

Usage:
  python3 generator/auto_rank_difficulty.py --dry-run
  python3 generator/auto_rank_difficulty.py            # применяет
"""
import re
import sys
import yaml
from pathlib import Path

BASE = Path(__file__).resolve().parent / "static_primitives"


# ─── Явные списки для junior ──────────────────────────────────
RANK_1_NAMES = {
    'files_touch_create', 'files_remove_file', 'files_copy_file',
    'files_create_symlink', 'files_move_file',
    'view_cat_display', 'view_head_lines', 'view_tail_lines',
    'view_nano_edit', 'view_less_marker',
    'process_top_snapshot', 'process_htop_snapshot', 'process_ps_list',
    'disks_df_report', 'disks_lsblk_info', 'disks_du_calculate',
    'users_groupadd_create', 'users_usermod_shell',
    'network_ping_localhost', 'network_ssh_keyscan',
    'package_dpkg_list', 'package_apt_cache_search',
    'copy_file_to_directory', 'create_file_with_content',
    'count_lines_and_words', 'move_and_rename_file',
    # chaos-junior тривиальные
    'apt-locked', 'chmod-000', 'cron-conf-broken', 'cron-stopped',
    'user-deleted', 'group-missing', 'hostname-broken',
    'script-missing-shebang', 'script-no-exec',
}

RANK_2_NAMES = {
    'bash_hello_script', 'bash_vars_script', 'bash_args_script',
    'bash_if_file_check', 'bash_func_script', 'bash_loop_for',
    'bash_while_countdown', 'bash_array_script', 'bash_case_script',
    'bash_readfile_line',
    'archive_gzip_compress', 'archive_gunzip_restore',
    'archive_tar_create', 'archive_targz_create', 'archive_zip_create',
    'network_wget_download', 'network_scp_generate_key',
    'permissions_chmod_change', 'permissions_chown_change',
    'permissions_acl_set', 'permissions_suid_set', 'permissions_umask_create',
    'users_useradd_create', 'users_passwd_change', 'users_chage_expiry',
    'scheduler_cron_add', 'scheduler_at_systemd',
    'disks_mount_tmpfs', 'disks_umount_tmpfs',
    'package_rpm_explain', 'package_yum_explain',
    # chaos-junior средние
    'dns-broken', 'hosts-broken', 'interface-down', 'resolv-broken',
    'wrong-gateway', 'wrong-repo', 'dhcp-broken',
    'disk-full-files', 'disk-full-inodes', 'log-full', 'tmp-full',
    'missing-key', 'dpkg-corrupted',
    'script-incorrect-path', 'script-syntax-error',
    'nginx-stopped',
}


def compute_rank(data: dict, name: str, level: str) -> int:
    themes = data.get('themes') or []
    if not isinstance(themes, list):
        themes = []

    # 1. Флагманы — по уровню
    if 'flagship' in themes:
        if level == 'junior':
            return 4   # Hard для junior-студента
        if level == 'middle':
            return 4
        if level == 'senior':
            return 5
        return 4

    # 2. Все investigation без flagship — расследование
    if '_investigation' in name:
        return 4

    # 3. Junior — по именам
    if level == 'junior':
        if name in RANK_1_NAMES:
            return 1
        if name in RANK_2_NAMES:
            return 2
        return 2  # по умолчанию — Easy+

    # 4. Middle — всегда 3 (Medium)
    if level == 'middle':
        return 3

    # 5. Senior
    if level == 'senior':
        return 4

    return 2


def apply_rank(path: Path, rank: int) -> str:
    """Вставляет/обновляет difficulty_rank после level. Возвращает 'added'|'updated'|'skip'."""
    text = path.read_text()

    if re.search(r'^difficulty_rank:\s*\d+\s*$', text, flags=re.MULTILINE):
        new_text = re.sub(
            r'^difficulty_rank:\s*\d+\s*$',
            f'difficulty_rank: {rank}',
            text, count=1, flags=re.MULTILINE
        )
        if new_text == text:
            return 'skip'
        path.write_text(new_text)
        return 'updated'

    # Вставка после level
    new_text, n = re.subn(
        r'^(level:\s*\w+\s*)$',
        rf'\1\ndifficulty_rank: {rank}',
        text, count=1, flags=re.MULTILINE
    )
    if n == 0:
        return 'skip'
    path.write_text(new_text)
    return 'added'


def main():
    dry_run = '--dry-run' in sys.argv

    stats = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
    actions = {'added': 0, 'updated': 0, 'skip': 0}
    total = 0
    errors = []

    for yaml_file in sorted(BASE.rglob("*.yaml")):
        try:
            data = yaml.safe_load(yaml_file.read_text())
            if not data or 'name' not in data:
                continue

            name = data['name']
            level = data.get('level', 'junior')
            rank = compute_rank(data, name, level)
            stats[rank] += 1
            total += 1

            if dry_run:
                print(f"  {rank}  {level:8s}  {yaml_file.parent.name:15s}  {name}")
            else:
                action = apply_rank(yaml_file, rank)
                actions[action] += 1
        except Exception as e:
            errors.append((yaml_file.name, str(e)))

    print()
    print(f"═══ Итого: {total} YAML ═══")
    for r in sorted(stats):
        bar = '█' * (stats[r] // 5 + 1)
        print(f"  rank {r}: {stats[r]:3d}  {bar}")
    if not dry_run:
        print()
        print(f"  added:   {actions['added']}")
        print(f"  updated: {actions['updated']}")
        print(f"  skip:    {actions['skip']}")
    if errors:
        print(f"\nОшибки ({len(errors)}):")
        for n, e in errors[:10]:
            print(f"  {n}: {e}")


if __name__ == '__main__':
    main()
