// 試用頁網址加 ?selftest=1：自動跨月、跨週滑，每一格量資訊卡在畫面上的高度有沒有變。?freeze=0.4 停在換月滑到一半的樣子
const q0 = new URLSearchParams(location.search);
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(requestAnimationFrame);
const out = Object.assign(document.createElement('pre'), { id: 'result', style: 'position:fixed;left:0;top:0;width:100vw;max-height:70vh;overflow:auto;z-index:200;background:#fff;color:#000;font:11px/1.4 monospace;padding:8px;margin:0;white-space:pre-wrap' });
const card = () => document.getElementById('day-panel');
const pane = () => document.querySelectorAll('.touch-pan-y .w-1\\/3')[1];
const monthNow = () => { const y = document.querySelector('#sky .tabular-nums').textContent.match(/\d{4}/)[0], m = document.querySelector('h1').textContent; return `${y}-${m.padStart(2, '0')}`; };
const title = () => document.querySelector('.day-pane.cur .font-serif')?.firstChild.textContent;
async function go(month) {
    for (let i = 0; i < 40 && monthNow() !== month; i++) { document.querySelector(`[aria-label="${monthNow() < month ? '下個月' : '上個月'}"]`).click(); await wait(480); }
}
const cell = n => [...pane().querySelectorAll('.wk-row > div')].find(d => d.querySelector('.daynum')?.textContent.trim() === String(n));
async function open(date) { await go(date.slice(0, 7)); cell(Number(date.slice(8))).click(); await wait(500); }
const fire = (type, x, y) => card().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, button: 0 }));
async function swipe(step, watchMs = 800) {
    const r = card().getBoundingClientRect(), y = r.top + 40, x0 = r.left + r.width * (step > 0 ? .85 : .15), start = r.top;
    let worst = 0, last = start, jump = 0, end = start, sideways = false;
    const look = () => { const t = card()?.getBoundingClientRect().top; if (t == null) return; worst = Math.max(worst, Math.abs(t - start)); jump = Math.max(jump, Math.abs(t - last)); last = end = t; if (document.getElementById('app').scrollTop || document.documentElement.scrollLeft) sideways = true; };
    fire('pointerdown', x0, y);
    for (let i = 1; i <= 12; i++) { fire('pointermove', x0 - step * r.width * .6 * i / 12, y); await frame(); look(); }
    fire('pointerup', x0 - step * r.width * .6, y);
    const busy = () => document.querySelector('[style*="position: absolute"][aria-hidden]') || document.getElementById('app').style.overflow || !card()?.classList.contains('idle');
    for (const t = performance.now(); performance.now() - t < (busy() ? 5000 : watchMs) && !q0.has('freeze') || performance.now() - t < watchMs;) { await frame(); look(); }
    for (let i = 0; i < 6; i++) { await frame(); look(); }
    return { worst: +worst.toFixed(1), jump: +jump.toFixed(1), sideways };
}
const state = () => {
    const row = card()?.previousElementSibling, n = title()?.match(/月(\d+)日/)?.[1];
    const under = !!row && [...row.querySelectorAll('.daynum')].some(d => d.textContent.trim() === n);
    const near = row ? Math.abs(row.getBoundingClientRect().bottom - card().getBoundingClientRect().top) < 1 : false;
    const left = document.querySelectorAll('[style*="position: absolute"][aria-hidden]').length;
    return { title: title(), month: monthNow(), under: under && near, left, gap: document.getElementById('month-gap')?.offsetHeight ?? '-', spacer: document.getElementById('scroll-spacer').offsetHeight, y: Math.round(scrollY) };
};
const place = async where => {
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: where === 'top' ? 0 : where === 'bottom' ? max : Math.max(0, Math.min(max, scrollY + card().getBoundingClientRect().top - innerHeight * .4)), behavior: 'instant' });
    await wait(350);
};
export async function selfTest(q) {
    const framed = parent !== window;
    if (!framed) document.body.append(out);
    const log = t => { out.textContent += t + '\n'; if (framed) parent.postMessage({ id: q.get('id'), text: out.textContent }, '*'); };
    log(`畫面 ${innerWidth}×${innerHeight}`);
    await wait(1500);
    let bad = 0;
    const runs = [
        ['2026-12-31', [1, -1]], ['2027-01-01', [-1, 1]], ['2027-01-31', [1, -1]], ['2027-02-28', [1, -1]],
        ['2027-05-01', [-1, 1]], ['2026-11-01', [-1, 1]], ['2026-10-31', [1, 1, -1, -1]],
        ['2026-12-26', [1, -1]], ['2026-12-13', [-1, 1]], ['2026-12-30', [1, 1, 1, 1, -1, -1, -1, -1]],
    ];
    for (const where of (q.get('at') || 'top,middle,bottom').split(',')) for (const [date, steps] of runs) {
        await open(date); await place(where);
        let line = '', want = date;
        for (const step of steps) {
            const [y, m, d] = want.split('-').map(Number), n = new Date(y, m - 1, d + step);
            want = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
            const r = await swipe(step), s = state();
            const right = s.title === `${n.getMonth() + 1}月${n.getDate()}日` && s.month === want.slice(0, 7) && s.under && !s.left && !r.sideways;
            const ok = right && r.worst <= 1; if (!ok) bad++;
            line += `\n   ${ok ? '✓' : '✗'} →${want.slice(5)} 卡移 ${r.worst}px${right ? '' : ' 狀態不對 ' + JSON.stringify(s)} 空白${s.gap} 補白${s.spacer} y${s.y}`;
        }
        log(`${where} ${date}${line}`);
        card()?.querySelector('.day-pane.cur [title="收起"]').click(); await wait(450);
        const s = state(); if (s.gap !== '-' && s.gap !== 0) { bad++; log('   ✗ 收起後空白沒收掉 ' + s.gap); }
    }
    // 換月後往下捲：捲出畫面的空白要拿掉、畫面不動
    if (document.getElementById('month-gap')) {
        await open('2026-12-31'); await place('top'); await swipe(1);
        const g0 = state().gap; window.scrollTo({ top: 480, behavior: 'instant' }); await frame(); const t0 = card().getBoundingClientRect().top; await wait(600);
        const moved = Math.abs(card().getBoundingClientRect().top - t0), ok = moved <= 1; if (!ok) bad++;
        log(`${ok ? '✓' : '✗'} 捲動後收空白 ${g0}→${state().gap}，卡移 ${moved.toFixed(1)}px`);
    }
    log(bad ? `完成：${bad} 項不對` : '完成：全部通過');
}
export async function freeze(q) {
    await wait(1500);
    await open(q.get('date') || '2026-12-31'); await place(q.get('at') || 'middle');
    const at = Number(q.get('freeze')), animate = Element.prototype.animate, timer = window.setTimeout;
    if (at < 1) {
        Element.prototype.animate = function (...a) { const an = animate.apply(this, a); an.pause(); an.currentTime = at * a[1].duration; return an; };
        window.setTimeout = (fn, ms, ...a) => ms === 450 || ms === 410 ? 0 : timer(fn, ms, ...a);
    }
    if (q.get('step') !== '0') await swipe(Number(q.get('step') || 1));
}
