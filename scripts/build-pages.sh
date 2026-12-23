#!/usr/bin/env bash
# Собирает статическую копию сайта и публикует её в ветку gh-pages (GitHub Pages).
# GitHub Pages не выполняет PHP: админка и отправка заявок там не работают,
# это витрина для показа. Боевой сайт — PHP-хостинг из ветки main.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$(mktemp -d)"
for f in index about; do
  php "$f.php" | sed 's/href="about\.php"/href="about.html"/g' > "$OUT/$f.html"
done
cp -r assets "$OUT/"
# фото и видео, загруженные через админку
if compgen -G "uploads/*/*" > /dev/null; then mkdir -p "$OUT/uploads"; cp -r uploads/*/ "$OUT/uploads/"; fi
touch "$OUT/.nojekyll"
cd "$OUT"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" \
  commit -q -m "Статическая сборка для GitHub Pages"
git push -f "$(git -C "$OLDPWD" remote get-url origin)" gh-pages
rm -rf "$OUT"
