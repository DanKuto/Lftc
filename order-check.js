// 試用頁網址加 ?selftest=1：自動拖很多次，檢查資訊卡、月曆、存下來的順序是不是一樣，以及畫面有沒有跳
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(requestAnimationFrame);
const out = Object.assign(document.createElement('pre'), { id: 'result', style: 'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;z-index:200;background:#fff;color:#000;font:11px/1.4 monospace;padding:8px;margin:0;white-space:pre-wrap' });
const log = text => { out.textContent += text + '\n'; };
const items = () => [...document.querySelectorAll('.day-pane.cur .day-item')];
const idOf = el => el.dataset.flip.split('|')[1];
const card = () => items().map(idOf).join(' ');
const month = () => document.querySelectorAll('.touch-pan-y .w-1\\/3')[1];
const calendar = date => [...month().querySelectorAll('.wk-row [data-flip]')].filter(el => el.dataset.flip.endsWith('|' + date)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(el => el.dataset.flip.split('|')[0]).join(' ');
const openDay = async n => { [...month().querySelectorAll('.wk-row > div')].find(d => d.querySelector('.daynum')?.textContent.trim() === String(n)).click(); await wait(500); };
const fire = (el, type, y, x = 0) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, button: 0 }));
async function drag(from, to, { end = 'pointerup', wobble = 60 } = {}) {
    const list = items(), handle = list[from].querySelector('.drag-handle');
    handle.scrollIntoView({ block: 'center', behavior: 'instant' }); await wait(80);
    const y0 = handle.getBoundingClientRect().top + 22;
    let y = y0; fire(handle, 'pointerdown', y);
    const goal = () => { const h = items(); const me = h[from]; const mid = h.map(e => e.offsetTop); return to > from ? mid[to] + h[to].offsetHeight - mid[from] - me.offsetHeight : mid[to] - mid[from]; };
    const total = goal(), start = scrollY;
    for (let i = 0; i < 240; i++) {
        const need = total - (scrollY - start);
        const target = Math.max(20, Math.min(innerHeight - 20, y0 + need));
        y += Math.max(-24, Math.min(24, target - y));
        fire(handle, 'pointermove', y, i % 2 ? wobble : -wobble);
        await frame();
        if (Math.abs(target - y) < 1 && Math.abs(y0 + need - target) < 1) break;
    }
    await wait(60);
    const cardEl = document.getElementById('day-panel');
    fire(handle, end, y);
    // 放開之後每一格量：資訊卡的位置、每一項在畫面上的位置，不能突然跳
    let last = null, jump = 0, cardMove = 0; const top0 = cardEl.getBoundingClientRect().top;
    for (const t = performance.now(); performance.now() - t < 750;) {
        const now = new Map(items().map(el => [idOf(el), el.getBoundingClientRect().top]));
        if (last) now.forEach((v, k) => { jump = Math.max(jump, Math.abs(v - last.get(k))); });
        last = now; cardMove = Math.max(cardMove, Math.abs(cardEl.getBoundingClientRect().top - top0));
        await frame();
    }
    return { jump: Math.round(jump), cardMove: Math.round(cardMove) };
}
export async function selfTest() {
    document.body.append(out);
    await wait(1500);
    let bad = 0, worstJump = 0, worstCard = 0, n = 0;
    const check = (name, ok, detail = '') => { if (!ok) bad++; log(`${ok ? '✓' : '✗'} ${name} ${detail}`); };
    await openDay(30);
    log('30 日開始：卡 ' + card() + '｜月曆 ' + calendar('2026-12-30'));
    const one = async (from, to) => {
        const want = card().split(' '); want.splice(to, 0, want.splice(from, 1)[0]);
        const r = await drag(from, to); n++;
        worstJump = Math.max(worstJump, r.jump); worstCard = Math.max(worstCard, r.cardMove);
        const got = card(), cal = calendar('2026-12-30');
        check(`第 ${from + 1} 項拖到第 ${to + 1}`, got === want.join(' ') && cal === got, `卡 ${got}｜月曆 ${cal}｜跳 ${r.jump}px｜卡片移 ${r.cardMove}px`);
    };
    for (const [a, b] of [[0, 1], [1, 0], [0, 3], [3, 0], [2, 1], [1, 3], [0, 2]]) await one(a, b);
    check('拖的時候手指左右晃，沒有換到別天', document.querySelector('.day-pane.cur').textContent.includes('12月30日'));
    const before = card(); await drag(0, 2, { end: 'pointercancel' }); check('拖到一半被打斷就回原位', card() === before, card());
    window.trialFail = true; const say = window.alert; let said = ''; window.alert = m => { said = m; };
    await drag(0, 1); await wait(300); window.trialFail = false; window.alert = say;
    check('存不進去就換回來並提醒', card() === before && said.includes('沒有存成功'), said);
    const saved = card();
    for (const day of [28, 29, 31]) { await openDay(day); const date = '2026-12-' + day; check(`${day} 日的卡和月曆一樣`, card() === calendar(date), `卡 ${card()}｜月曆 ${calendar(date)}`); }
    sessionStorage.trialSaved = saved;
    log(`${bad ? '✗ 有 ' + bad + ' 項不對' : '✓ 全部通過'}：拖 ${n} 次，最大單格移動 ${worstJump}px，資訊卡最多移動 ${worstCard}px，存下的順序 ${saved}`);
}

// ?selftest=hold：拖到一半停住，看拿起來的樣子
export async function holdDrag() {
    await wait(1500); await openDay(30);
    const el = items()[0], handle = el.querySelector('.drag-handle');
    el.scrollIntoView({ block: 'center', behavior: 'instant' }); await wait(100);
    const y = handle.getBoundingClientRect().top + 22;
    fire(handle, 'pointerdown', y); await frame();
    for (let i = 1; i <= 20; i++) { fire(handle, 'pointermove', y + i * 8); await frame(); }
}

// ?selftest=excel：按匯出、把產生的 Excel 檔讀回來，跟資訊卡的順序比
export async function excelTest() {
    document.body.append(out); await wait(1500);
    const names = () => items().map(el => el.querySelector('.font-serif').textContent.trim());
    await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js', onload: ok, onerror: no })));
    let bytes = null;
    XLSX.writeFile = book => { bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }); };
    document.querySelector('[title*="搜尋"], [aria-label*="搜尋"]').click(); await wait(400);
    const run = async () => {
        bytes = null; [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '匯出EXCEL').click();
        for (let i = 0; i < 50 && !bytes; i++) await wait(100);
        const sheet = XLSX.read(bytes, { type: 'array' }).Sheets['每日排程'], days = {}; let day = '';
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false }).map(r => r.slice(-9));
        rows.slice(1).forEach(r => { day = r[0] || day; (days[day] ||= []).push(r[3]); });
        return { days, rows, ref: sheet['!ref'], merges: (sheet['!merges'] || []).length };
    };
    const show = days => ['12月28日', '12月29日', '12月30日', '12月31日', '1月5日'].map(d => `${d} ${days[d].join('、')}`).join('\n');
    const before = await run();
    log('還沒拖：\n' + show(before.days));
    await openDay(30); await drag(0, 3); await drag(0, 1); await wait(300);
    const after = await run();
    log('\n30 日拖過以後：\n' + show(after.days) + '\n');
    let bad = 0;
    for (const n of [28, 29, 30, 31]) {
        await openDay(n); const ok = names().join() === after.days[`12月${n}日`].join(); if (!ok) bad++;
        log(`${ok ? '✓' : '✗'} ${n} 日 Excel 和資訊卡一樣：${names().join('、')}`);
    }
    const flat = r => JSON.stringify(r.rows.map(x => x.slice(2).join('|')).sort());
    const same = flat(before) === flat(after) && before.ref === after.ref && before.merges === after.merges; if (!same) bad++;
    log(`${same ? '✓' : '✗'} 每一列的內容、範圍、合併格數都沒變，只有上下順序不同（${after.rows.length} 列，${after.ref}）`);
    const keep = ['12月22日', '12月23日', '12月24日'].every(d => before.days[d].join() === after.days[d].join()); if (!keep) bad++;
    log(`${keep ? '✓' : '✗'} 沒拖過的 12/22–24 跟原來一樣\n${bad ? '✗ 有不對' : '✓ 全部通過'}`);
}
