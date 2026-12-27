import assert from 'node:assert/strict';
import { compareTasks, exportOrder, between, keyBeside, placeInTracks } from './order.js';

const task = (id, startDate, days = 1, contractor = '領鋒', extra = {}) => ({ id, startDate, days, contractor, site: 'AP7', endDate: startDate.slice(0, 8) + String(Number(startDate.slice(8)) + days - 1).padStart(2, '0'), ...extra });
const order = list => [...list].sort(compareTasks).map(t => t.id).join('');
const move = (list, id, neighborId, below) => {
    const t = list.find(x => x.id === id);
    return list.map(x => x === t ? { ...x, sortKey: keyBeside(list, t, list.find(n => n.id === neighborId), below) } : x);
};
const onDay = (list, date) => list.filter(t => t.startDate <= date && t.endDate >= date);

// 沒拖過：開始日早的在上、同一天開始的天數多的在上，跟以前一樣
let list = [task('c', '2027-01-05'), task('a', '2027-01-04', 1), task('b', '2027-01-04', 5)];
assert.equal(order(list), 'bac');

// 拖過以後，那一項的每一天都照新順序；其他工項彼此的順序不變
list = move(list, 'b', 'c', true);
assert.equal(order(list), 'acb');
assert.equal(order(onDay(list, '2027-01-04')), 'ab');
assert.equal(order(onDay(list, '2027-01-05')), 'cb');
list = move(list, 'b', 'a', false);
assert.equal(order(list), 'bac');

// 隨便拖很多次，每次結果都要剛好等於手上拖出來的樣子，字串也不會卡住
list = 'abcdef'.split('').map(id => task(id, '2027-01-04'));
let expected = order(list).split(''), seed = 7;
const random = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
for (let i = 0; i < 2000; i++) {
    const from = random(6), to = random(6);
    if (from === to) continue;
    const id = expected[from], neighbor = expected[to];
    list = move(list, id, neighbor, to > from);
    expected.splice(from, 1);
    expected.splice(to, 0, id);
    assert.equal(order(list), expected.join(''), `第 ${i} 次`);
}
for (const [low, high] of [['', ''], ['', '5'], ['5', ''], ['5', '51'], ['', '01'], ['49', '5']]) {
    const mid = between(low, high);
    assert.ok(mid > low && (!high || mid < high) && !mid.endsWith('0'), `${low}–${high}：${mid}`);
}

// 月曆分層：沒拖過的照舊往上補空位；有拖過的那幾天照順序往下放，放假日名稱佔第一層
const place = (segments, holidays = []) => {
    const usage = Array.from({ length: 7 }, (_, i) => holidays.includes(i) ? { 0: 'holiday' } : {});
    placeInTracks(segments.map(([id, days, moved = false]) => ({ id, days, moved })), usage);
    return usage.map(day => Object.values(day).join(''));
};
assert.deepEqual(place([['A', [1, 2]], ['B', [2, 3]], ['C', [3]]]).slice(1, 4), ['A', 'AB', 'CB']);
assert.deepEqual(place([['A', [1, 2]], ['B', [2, 3]], ['C', [3], true]]).slice(1, 4), ['A', 'AB', 'BC']);
assert.deepEqual(place([['X', [3]], ['T', [1, 2, 3, 4], true]], [3]).slice(1, 5), ['T', 'T', 'holidayXT', 'T']);

// 匯出 Excel：沒拖過的那天照包商；拖過的工項在的每一天都跟資訊卡一樣
list = [task('a', '2027-01-04', 2, 'B'), task('b', '2027-01-04', 1, 'A'), task('c', '2027-01-05', 1, 'A'), task('d', '2027-01-06', 1, 'B'), task('e', '2027-01-06', 1, 'A')];
const exported = date => { const day = onDay(list, date); return day.sort(exportOrder(day)).map(t => t.id).join(''); };
assert.deepEqual(['2027-01-04', '2027-01-05', '2027-01-06'].map(exported), ['ba', 'ca', 'ed']);
list = move(move(list, 'a', 'c', true), 'c', 'a', true);
for (const date of ['2027-01-04', '2027-01-05']) assert.equal(exported(date), order(onDay(list, date)));
assert.equal(exported('2027-01-05'), 'ac');
assert.equal(exported('2027-01-06'), 'ed');

console.log('order.js 測試通過');
