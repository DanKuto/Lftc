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
node cwa.test.mjs >/dev/null || bad "cwa.mjs 的測試沒過（node cwa.test.mjs）"
node --check api/weather.mjs || bad "api/weather.mjs 有語法錯誤"
grep -rqE "CWA-[0-9A-F]{8}-" --include=*.js --include=*.mjs --include=*.html --include=*.md . && bad "氣象署授權碼不能寫在檔案裡，只能放 Vercel 環境變數 CWA_API_KEY"
[ "$(git show origin/main:index.html | sed -n '/exportExcel() {/,/isTaskCompleted(task)/p')" = "$(sed -n '/exportExcel() {/,/isTaskCompleted(task)/p' index.html)" ] || bad "匯出 Excel 的程式和正式版 main 不一樣"

[ $fail -eq 0 ] && echo "✓ check 全部通過"
exit $fail
