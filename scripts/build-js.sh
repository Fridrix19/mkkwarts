#!/usr/bin/env bash
# Пересобирает assets/js/house3d.min.js. Нужны three и esbuild: npm i three esbuild (папку с node_modules можно передать первым аргументом).
set -euo pipefail
cd "$(dirname "$0")/.."
M="${1:-.}/node_modules"
NODE_PATH="$M" "$M/.bin/esbuild" src/house3d.js --bundle --minify --format=iife --target=es2019 --outfile=assets/js/house3d.min.js
