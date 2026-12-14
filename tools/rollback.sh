#!/usr/bin/env bash
# Откатить сайт к прошлому деплою одной командой.
#   bash tools/rollback.sh                 — к предпоследнему тегу deploy-*
#   bash tools/rollback.sh <тег или коммит> — к конкретной точке (например pre-overhaul-2026-12-14)
# Делает новый коммит «Откат к …» поверх main (история не переписывается, откат можно откатить).
set -euo pipefail
cd "$(dirname "$0")/.."
git checkout -q main && git pull -q origin main
target="${1:-$(git tag -l 'deploy-*' --sort=-creatordate | sed -n 2p)}"
[ -n "$target" ] || { echo "Не нашёл, к чему откатывать. Укажи тег: bash tools/rollback.sh pre-overhaul-2026-12-14"; exit 1; }
git rev-parse -q --verify "$target^{commit}" >/dev/null || { echo "Нет такого тега/коммита: $target"; exit 1; }
git read-tree --reset -u "$target"      # рабочая папка и индекс = как в $target (лишние файлы уходят)
git -c user.name="DATING CRAFT" -c user.email="noreply@datingcraft.local" commit -qm "Откат к $target" || { echo "Уже в этом состоянии"; exit 0; }
git push -q origin main
echo "Откатил к $target. Через 1–2 минуты на https://datingcraft.ru/ будет прежняя версия."
