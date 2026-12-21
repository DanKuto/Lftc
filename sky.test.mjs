import assert from 'node:assert/strict';
import { skyState, sunAt, moonAt, across, contrast, KINDS, TAIWAN } from './sky.js';
import { HOLIDAYS, holidayName } from './holidays.js';

const tw = s => new Date(s + '+08:00');
assert.equal(holidayName('2026-12-25'), '行憲日');
assert.ok(Object.values(HOLIDAYS).flatMap(Object.values).every(name => name.length <= 3), '放假名稱最多三個字，不然星期日會被切到');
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

// 畫面面向南方：太陽月亮從左邊（東）升起、往右邊（西）落下，正午在中間最高
const sunSpot = t => skyState({ date: tw(t) }).scene.sunSpot, moonSpot = t => skyState({ date: tw(t) }).scene.moonSpot;
const [rise, eleven, noon, afternoon, dusk] = ['2026-12-21T06:45', '2026-12-21T11:00', '2026-12-21T11:55', '2026-12-21T15:00', '2026-12-21T17:05'].map(t => sunSpot(t + ':00'));
assert.ok(rise[0] < .35 && dusk[0] > .65, `冬天日出在左、日落在右 ${rise[0]} ${dusk[0]}`);
assert.ok(eleven[0] > .4 && eleven[0] < .5 && eleven[1] > .65, `上午 11 點太陽在中間偏左、高高的 ${eleven}`);
assert.ok(Math.abs(noon[0] - .5) < .02 && noon[1] > eleven[1] && noon[1] > afternoon[1], '正午太陽在正中間、最高');
assert.ok(rise[1] < .15 && dusk[1] < .15, '剛升起和快落下時貼著山');
const [summerRise, summerSet] = [sunSpot('2027-06-21T05:15:00'), sunSpot('2027-06-21T18:40:00')];
assert.ok(summerRise[0] < rise[0] && summerSet[0] > dusk[0], '夏天日出偏東北、日落偏西北，比冬天更靠兩邊');
const moonRise = moonSpot('2026-12-24T17:45:00'), moonSet = moonSpot('2026-12-25T06:30:00');
assert.ok(moonRise[0] < .3 && moonSet[0] > .7, `月亮也是左升右落 ${moonRise[0]} ${moonSet[0]}`);
for (let m = 0, prev; m < 1440 * 3; m += 5) {
    const moon = moonAt(new Date(tw('2026-12-24T00:00:00').getTime() + m * 60000)), u = across(moon);
    if (moon.isUp && prev !== undefined) assert.ok(Math.abs(u - prev) < .05, `月亮經過頭頂時不能從一邊跳到另一邊 ${m}`); prev = moon.isUp ? u : undefined;
}

let low = { v: 99 };
for (const month of [0, 2, 5, 8, 11]) for (const kind in KINDS) for (let m = 0; m < 1440; m += 10) {
    const date = new Date(tw(`2026-${String(month + 1).padStart(2, '0')}-21T00:00:00`).getTime() + m * 60000);
    const r = skyState({ date, kind, place: TAIWAN });
    assert.ok(Object.values(r.scene).flat().every(Number.isFinite), `${month} ${kind} ${m}`);
    const v = Math.min(...r.samples.map(s => contrast(r.ink, s)));
    if (v < low.v) low = { v, month, kind, m };
}
console.log('標題文字最低對比', low);
assert.ok(low.v >= 3, '標題文字和天空的對比不夠');
console.log('✓ sky 測試通過');
