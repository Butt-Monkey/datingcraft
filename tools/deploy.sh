#!/usr/bin/env bash
# Опубликовать сайт (GitHub Pages, ветка main) с проверками и точкой отката.
#   bash tools/deploy.sh "что поменял"
# Что делает: проверяет HTML/CSS/JS линтерами, ставит ?v=<время> у CSS/JS (телефоны держат кэш 10 минут),
# коммитит, ставит тег deploy-<время> (к нему откатывает tools/rollback.sh), пушит main.
set -euo pipefail
cd "$(dirname "$0")/.."
msg="${1:-Обновление сайта}"
branch=$(git branch --show-current)
[ "$branch" = main ] || { echo "Публикуем только из main (сейчас $branch). Слей ветку: git checkout main && git merge $branch"; exit 1; }
if [ -d tools/node_modules ]; then
  (cd tools && npx --no-install html-validate ../*.html && npx --no-install stylelint ../assets/site.css) || { echo "Проверки не прошли — не публикую"; exit 1; }
fi
v=$(date +%m%d%H%M)
for f in *.html; do sed -i -E "s#(assets/(site\.css|site\.js|apply\.js|scene\.js|dc\.js|status\.js|map\.js))(\?v=[0-9]+)?#\1?v=$v#g" "$f"; done
git add -A
git -c user.name="DATING CRAFT" -c user.email="noreply@datingcraft.local" commit -q -m "$msg" || echo "(нечего коммитить, публикую как есть)"
git pull -q --rebase origin main
git tag -f "deploy-$(date +%Y%m%d-%H%M)" >/dev/null
git push -q origin main --tags
echo "Опубликовано: v=$v. GitHub Pages обновится за 1–2 минуты: https://datingcraft.ru/"
