// 試用頁專用：假的資料庫，資料只存在這台裝置的瀏覽器，不會連到正式行事曆
const KEY = 'lftc.trial.v2';
const t = (id, site, contractor, mainCategory, subItems, startDate, endDate, days, managers, extra = {}) => [id, { site, contractor, mainCategory, subItems, startDate, endDate, days, managers, locations: [{ phase: '廠區', building: 'FAB', floor: 'L10' }], remark: '', permits: ['一般施工單'], includeSaturday: false, includeSunday: false, isCompleted: false, isSuspended: false, completedDays: [], ...extra }];
const seed = () => Object.fromEntries([
    t('a1', 'AP7', '和億', '基地訊號', ['光纖管線', '配管'], '2026-12-28', '2027-01-07', 9, ['睿智']),
    t('a2', 'AP7', '領鋒', '機櫃安裝', ['機櫃定位'], '2026-12-29', '2026-12-31', 3, ['昱凱'], { remark: '09:00 進場' }),
    t('b1', 'F25', '鑫家', '開盤送電', ['電線佈放'], '2026-12-30', '2026-12-31', 2, ['國展']),
    t('a3', 'AP7', '常祐', '類比電話', ['配管', '電話機安裝'], '2026-12-30', '2026-12-30', 1, ['旭承']),
    t('a4', 'AP7', '韋智', '測PIM', ['PIM量測'], '2026-12-31', '2026-12-31', 1, ['慶日']),
    t('b2', 'F25', '恆邑', '物料運送', ['設備進場'], '2026-12-28', '2026-12-28', 1, ['雯欣']),
    t('a5', 'AP7', '明凱', '設備驗收', ['設備驗收'], '2027-01-04', '2027-01-06', 3, ['香雲']),
    t('a6', 'AP7', '寰霈', '訊號改善', ['訊號查修'], '2027-01-05', '2027-01-05', 1, ['怡霈']),
    t('a7', 'AP7', '金鴻通', '吊掛作業', ['器具進場'], '2026-12-22', '2026-12-24', 3, ['語宸']),
    t('b3', 'F25', '金鐠鑼', '器材備料', ['跳線測試'], '2026-12-23', '2026-12-23', 1, ['承憲']),
    t('c1', 'AP7', '和億', '基地訊號', ['配管'], '2026-12-31', '2026-12-31', 1, ['睿智'], { remark: '長的卡' }),
    t('c2', 'F25', '領鋒', '機櫃安裝', ['機櫃定位'], '2026-12-31', '2026-12-31', 1, ['昱凱']),
    t('c3', 'F25', '明凱', '設備驗收', ['設備驗收'], '2026-12-31', '2026-12-31', 1, ['香雲']),
    // 二月才結束，所以翻到一月之後才讀得到：一月的列會在換月後變高
    t('d1', 'AP7', '長工', '長工項', ['跨月'], '2026-12-30', '2027-02-10', 31, ['香雲']),
    t('d2', 'AP7', '寰霈', '訊號改善', ['訊號查修'], '2027-01-29', '2027-02-03', 4, ['怡霈']),
    t('d3', 'F25', '恆邑', '物料運送', ['設備進場'], '2027-04-30', '2027-05-04', 3, ['雯欣']),
    t('d4', 'F25', '鑫家', '開盤送電', ['電線佈放'], '2026-10-30', '2026-11-02', 2, ['國展']),
]);
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
const write = data => localStorage.setItem(KEY, JSON.stringify(data));
const later = value => new Promise(resolve => setTimeout(resolve, 120, value));
export const resetTrial = () => localStorage.removeItem(KEY);
export const initializeApp = () => ({}), getFirestore = () => ({}), getAuth = () => ({});
export const enableIndexedDbPersistence = () => Promise.resolve();
export const collection = (db, name) => name, doc = (db, name, id) => ({ name, id }), where = (...args) => args, query = (name, ...rules) => ({ name, rules });
export const serverTimestamp = () => new Date().toISOString();
export const getDoc = () => later({ exists: () => false, data: () => undefined });
export const getDocs = ({ name, rules }) => {
    const site = name === 'tasks_F25' ? 'F25' : 'AP7';
    const found = Object.entries(read()).filter(([, d]) => d.site === site && rules.every(([field, op, value]) => op === '>=' ? d[field] >= value : d[field] <= value))
        .sort(([, a], [, b]) => a.endDate < b.endDate ? -1 : a.endDate > b.endDate ? 1 : 0);
    return later({ forEach: fn => found.forEach(([id, d]) => fn({ id, data: () => d })) });
};
export const updateDoc = async (ref, changes) => {
    if (window.trialFail) { await later(); throw new Error('trial'); }
    const data = read(); data[ref.id] = { ...data[ref.id], ...changes }; write(data); return later();
};
export const setDoc = async (ref, value) => { if (ref.name !== 'settings') { const data = read(); data[ref.id] = value; write(data); } return later(); };
export const addDoc = async (name, value) => { const id = 'n' + Date.now(), data = read(); data[id] = value; write(data); return later({ id }); };
export const deleteDoc = async ref => { const data = read(); delete data[ref.id]; write(data); return later(); };
export const signInWithEmailAndPassword = () => later(), signOut = () => later();
export const onAuthStateChanged = (auth, fn) => { setTimeout(fn, 100, { email: '試用' }); };
