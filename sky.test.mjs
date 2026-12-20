import assert from 'node:assert/strict';
import { skyState, solarTerms, sunAt, contrast, KINDS, describeCode, TAIWAN } from './sky.js';

const tw = s => new Date(s + '+08:00');
assert.deepEqual(solarTerms(2026, 11), { 7: '大雪', 22: '冬至' });
assert.deepEqual(solarTerms(2025, 11), { 7: '大雪', 21: '冬至' });
assert.deepEqual(solarTerms(2026, 1), { 4: '立春', 18: '雨水' });
assert.equal(solarTerms(2026, 3)[5], '清明');
assert.equal(sunAt(tw('2026-12-21T06:15:00')).isDay, false);
assert.equal(sunAt(tw('2026-12-21T06:55:00')).isDay, true);
assert.equal(sunAt(tw('2026-12-21T17:00:00')).isDay, true);
assert.equal(sunAt(tw('2026-12-21T17:35:00')).isDay, false);
assert.ok(Math.abs(sunAt(tw('2026-06-21T12:00:00')).elevation - 89) < 2);
assert.equal(describeCode(63).kind, 'rain');

let low = { v: 99 }, strip = { v: 99 };
for (const month of [0, 2, 5, 8, 11]) for (const kind in KINDS) for (let m = 0; m < 1440; m += 10) {
    const date = new Date(tw(`2026-${String(month + 1).padStart(2, '0')}-21T00:00:00`).getTime() + m * 60000);
    const r = skyState({ date, month, kind, place: TAIWAN });
    assert.ok(Object.values(r.scene).flat().every(Number.isFinite), `${month} ${kind} ${m}`);
    const v = Math.min(...r.samples.map(s => contrast(r.ink, s))), w = contrast('#fffaf2', r.front);
    if (v < low.v) low = { v, month, kind, m };
    if (w < strip.v) strip = { v: w, month, kind, m };
}
console.log('標題文字最低對比', low, '\n天氣文字最低對比', strip);
assert.ok(low.v >= 3, '標題文字和天空的對比不夠');
assert.ok(strip.v >= 4.5, '天氣文字和山的對比不夠');
console.log('✓ sky 測試通過');
