#!/usr/bin/env bash
# Сборка смыслового слоя из готовых векторов (pipeline/semantic/work/vec/). Запуск из корня сайта.
set -euo pipefail
cd "$(dirname "$0")"
t() { local s=$(date +%s); echo "== $*"; python3 "$@"; echo "== $1: $(( $(date +%s) - s )) с"; }
t assemble.py
t neighbors.py
t reuse.py
t motifs.py
t search_ix.py
t browser_model.py
t evaluate.py
t inspect_dump.py
t report.py
