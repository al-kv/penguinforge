#!/bin/bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RESULTS_FILE="${HOME}/validation_all_results.txt"
VENV="${PROJECT_DIR}/backend/venv/bin/activate"

if [ -f "$VENV" ]; then
    # shellcheck disable=SC1090
    source "$VENV"
fi

> "$RESULTS_FILE"
cd "$PROJECT_DIR"

for type in lab chaos; do
  for level in junior middle senior; do
    dir_path="$PROJECT_DIR/backend/scenarios/$type/$level"
    [ -d "$dir_path" ] || continue
    for dir in "$dir_path"/*/; do
      name=$(basename "$dir")
      echo "Проверяю $type/$level/$name ..."
      if python3 generator/validator.py "$dir" >~/validator_out_tmp.txt 2>&1; then
        echo "OK: $type/$level/$name" >> "$RESULTS_FILE"
      else
        echo "FAIL: $type/$level/$name" >> "$RESULTS_FILE"
        cat ~/validator_out_tmp.txt >> "$RESULTS_FILE"
      fi
      sleep 2
    done
  done
done

echo "Готово. Результаты в $RESULTS_FILE"
