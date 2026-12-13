#!/bin/bash
# 工項進度行事曆：commit 前跑 ./check.sh，全部通過才可以 commit。
cd "$(dirname "$0")"
fail=0
bad() { echo "✗ $1"; fail=1; }

grep -q "tasks_F22" index.html && bad "index.html 不能再用舊集合 tasks_F22"
grep -q "console.log" index.html && bad "index.html 不能留 console.log"
grep -Eq "setTimeout\([^)]*,\s*0\s*\)" index.html && bad "index.html 不能用 setTimeout(…, 0) 補丁"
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

[ $fail -eq 0 ] && echo "✓ check 全部通過"
exit $fail
