// 工項的上下順序：月曆和資訊卡共用這一套。
// 沒拖過的工項照開始日、天數（多的在上）、包商排；拖過的工項在資料裡多一個 sortKey，
// 內容是「排在哪個工項旁邊」：那個工項的開始日、天數…，加上 pos（那個工項本身是 '5'，比它小在上面、比它大在下面）。
const SELF = '5';
const names = new Intl.Collator('zh-Hant-TW');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const keyOf = t => t.sortKey || { start: t.startDate, days: parseInt(t.days) || 1, contractor: t.contractor || '', end: t.endDate, site: t.site, id: t.id, pos: SELF };
const comparePlace = (a, b) => cmp(a.start, b.start) || b.days - a.days || names.compare(a.contractor, b.contractor) || cmp(a.end, b.end) || cmp(a.site, b.site) || cmp(a.id, b.id);

export function compareTasks(x, y) {
    const a = keyOf(x), b = keyOf(y);
    return comparePlace(a, b) || cmp(a.pos, b.pos) || cmp(x.id, y.id);
}

// 匯出 Excel 時一天裡怎麼排：那天有拖過的工項就跟資訊卡一樣，沒有就照包商
export function exportOrder(tasksOnDay) {
    return tasksOnDay.some(t => t.sortKey) ? compareTasks : (a, b) => (a.contractor || '').localeCompare(b.contractor || '');
}

// 兩個小數字串（省略開頭的 0.）的中間值；low 空字串是 0、high 空字串是 1。用字串才不會拖很多次以後精度不夠
export function between(low, high) {
    const n = Math.max(low.length, high.length) + 1;
    const a = BigInt(low.padEnd(n, '0')), b = high ? BigInt(high.padEnd(n, '0')) : 10n ** BigInt(n);
    return String((a + b) / 2n).padStart(n, '0').replace(/0+$/, '');
}

// task 要緊貼在 neighbor 的下面（below）或上面：算出要存的 sortKey
export function keyBeside(all, task, neighbor, below) {
    const place = keyOf(neighbor);
    const others = all.filter(t => t.id !== task.id).map(keyOf).filter(k => comparePlace(k, place) === 0).map(k => k.pos).sort(cmp);
    const pos = below ? between(place.pos, others.find(p => p > place.pos) || '') : between(others.filter(p => p < place.pos).pop() || '', place.pos);
    return { ...place, pos };
}

// 月曆一週裡每段工項放第幾層。segments 要先照 compareTasks 排好，每段是 { id, moved, days }；
// usage[日] 是 { 層: 誰 }，放假日名稱先佔第 0 層。
// 有拖過的工項的那幾天，照順序一個一個往下放，月曆才會跟資訊卡一樣；其他天照舊，有空位就往上補。
export function placeInTracks(segments, usage) {
    const byHand = new Set(segments.filter(s => s.moved).flatMap(s => s.days));
    segments.forEach(({ id, days }) => {
        let track = 0;
        days.forEach(day => { if (byHand.has(day)) Object.keys(usage[day]).forEach(used => { track = Math.max(track, Number(used) + 1); }); });
        while (days.some(day => usage[day][track] !== undefined)) track++;
        days.forEach(day => { usage[day][track] = id; });
    });
}
