#!/bin/bash
# 工項進度行事曆：commit 前跑 ./check.sh，全部通過才可以 commit。
cd "$(dirname "$0")"
fail=0
bad() { echo "✗ $1"; fail=1; }

grep -q "tasks_F22" index.html && bad "index.html 不能再用舊集合 tasks_F22"
grep -q "console.log" index.html && bad "index.html 不能留 console.log"
grep -Eq "setTimeout\([^)]*,\s*0\s*\)" index.html && bad "index.html 不能用 setTimeout(…, 0) 補丁"
grep -q "location.hostname === 'dankuto.github.io'" index.html || bad "GitHub Pages 舊網址要轉到正式網址（那邊查不到天氣）"
grep -q "cutoff" index.html && bad "讀取工項不能有天數限制，舊月份也要看得到"
grep -q "firebase" F25/index.html && bad "F25/index.html 只能是轉址頁，整合版只放在根目錄 index.html"
grep -q "site=F25" F25/index.html || bad "F25/index.html 要轉到 ../?site=F25"

tmp=$(mktemp -d)
python3 - "$tmp/app.mjs" <<'PY'
import sys
s = open('index.html', encoding='utf-8').read()
a = s.index('<script type="module">') + len('<script type="module">')
open(sys.argv[1], 'w', encoding='utf-8').write(s[a:s.index('</script>', a)])
PY
node --check "$tmp/app.mjs" 2>/dev/null || bad "index.html 的程式有語法錯誤（node --check）"
rm -rf "$tmp"
node --no-warnings sky.test.mjs >/dev/null || bad "sky.js 的測試沒過（node sky.test.mjs）"
node order.test.mjs >/dev/null || bad "order.js 的測試沒過（node order.test.mjs）"
node cwa.test.mjs >/dev/null || bad "cwa.mjs 的測試沒過（node cwa.test.mjs）"
node --check api/weather.mjs || bad "api/weather.mjs 有語法錯誤"
grep -rqE "CWA-[0-9A-F]{8}-" --include=*.js --include=*.mjs --include=*.html --include=*.md . && bad "氣象署授權碼不能寫在檔案裡，只能放 Vercel 環境變數 CWA_API_KEY"
# 每天裡的排序在 order.js 的 exportOrder，由 order.test.mjs 檢查；其他部分（版面、內容）要跟正式版一樣
excel() { sed -n '/exportExcel() {/,/isTaskCompleted(task)/p' | sed '/將每天的項目/,/let dObj/d'; }
[ "$(git show origin/main:index.html | excel)" = "$(excel < index.html)" ] || bad "匯出 Excel 的程式和正式版 main 不一樣"
grep -q "tasksOnDay.sort(exportOrder(tasksOnDay))" index.html || bad "匯出 Excel 每天的排序要用 order.js 的 exportOrder"
grep -q "cdn.tailwindcss.com" index.html && bad "不要再用 Tailwind CDN（會在手機上即時編譯、拖慢開頁），樣式用 tailwind.css"
css=$(mktemp)
if npx --yes tailwindcss@3.4.19 -c tailwind.config.cjs -i tailwind.input.css -o "$css" --minify >/dev/null 2>&1; then
    cmp -s "$css" tailwind.css || bad "tailwind.css 不是最新的：改了 class 要跑 ./build-css.sh"
else echo "（略過 tailwind.css 檢查：這台電腦跑不了 npx tailwindcss）"; fi
rm -f "$css"

[ $fail -eq 0 ] && echo "✓ check 全部通過"
exit $fail
