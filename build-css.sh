#!/bin/sh
# 從 index.html 用到的 class 產生 tailwind.css（Tailwind 3.4.19，跟以前的 CDN 同一代）
set -e
cd "$(dirname "$0")"
npx --yes tailwindcss@3.4.19 -c tailwind.config.cjs -i tailwind.input.css -o tailwind.css --minify
