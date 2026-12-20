import assert from 'node:assert/strict';
import { skyState, sunAt, moonAt, contrast, KINDS, describeCode, TAIWAN } from './sky.js';
import { HOLIDAYS, holidayName } from './holidays.js';

const tw = s => new Date(s + '+08:00');
assert.equal(holidayName('2026-12-25'), '行憲紀念');
assert.equal(holidayName('2026-12-24'), undefined);
assert.ok(HOLIDAYS[new Date().getFullYear()], '今年的放假日還沒補進 holidays.js');
// 美國海軍天文台（aa.usno.navy.mil，2026-12-20 查）北緯 23.9、東經 120.7 的時刻，誤差容許 4 分鐘
const USNO = [
    [sunAt, '2026-12-20', '06:35', '17:14'], [sunAt, '2027-06-19', '05:10', '18:47'], [sunAt, '2027-08-27', '05:37', '18:21'],
    [moonAt, '2026-12-20', '13:35', '02:11', .79], [moonAt, '2026-12-24', '17:27', '06:42', 1], [moonAt, '2026-12-31', null, '11:46', .46], [moonAt, '2027-01-12', '09:20', '21:17', .16],
    [moonAt, '2027-03-15', '10:35', null, .44], [moonAt, '2027-06-19', '19:12', '04:57', 1], [moonAt, '2027-08-27', '00:17', '14:36', .28]
];
for (const [at, day, rise, set, lit] of USNO) {
    for (const [time, up] of [[rise, true], [set, false]]) if (time) {
        const t = tw(`${day}T${time}:00`).getTime();
        assert.equal(at(new Date(t - 240000)).isUp, !up, `${at.name} ${day} ${time} 前`); assert.equal(at(new Date(t + 240000)).isUp, up, `${at.name} ${day} ${time} 後`);
    }
    if (lit !== undefined) assert.ok(Math.abs(at(tw(`${day}T12:00:00`)).illuminated - lit) < .06, `${day} 亮面 ${at(tw(`${day}T12:00:00`)).illuminated}`);
}
const evening = moonAt(tw('2027-01-12T19:00:00')).light, dawn = moonAt(tw('2026-12-31T05:00:00')).light;
assert.ok(evening[0] > 0 && evening[1] < 0, '傍晚的眉月應該亮右下方'); assert.ok(dawn[0] < 0, '清晨的殘月應該亮左邊');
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
