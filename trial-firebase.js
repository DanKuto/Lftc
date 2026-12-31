// 試用頁專用：假的資料庫，資料只存在這台裝置的瀏覽器，不會連到正式行事曆
const KEY = 'lftc.trial.zero.v1';
const t = (path, site, contractor, mainCategory, subItems, startDate, endDate, days, managers, extra = {}) => [path, { ...(site && { site }), contractor, mainCategory, subItems, startDate, endDate, days, managers, locations: [{ phase: '廠區', building: 'FAB', floor: 'L10' }], building: 'FAB', floor: 'L10', location: '廠區 FAB L10', remark: '', permits: ['一般施工單'], completedDays: [], isCompleted: false, isSuspended: false, includeSaturday: false, includeSunday: false, ...extra }];
const seed = () => Object.fromEntries([
    t('tasks/a1', '', '和億', '基地訊號', ['光纖管線', '配管'], '2026-12-28', '2027-01-07', 9, ['睿智']),
    t('tasks/a2', 'AP7', '領鋒', '機櫃安裝', ['機櫃定位'], '2026-12-29', '2026-12-31', 3, ['昱凱'], { remark: '09:00 進場' }),
    t('tasks_F25/b1', 'F25', '鑫家', '開盤送電', ['電線佈放'], '2026-12-30', '2026-12-31', 2, ['國展']),
    t('tasks/a3', 'AP7', '常祐', '類比電話', ['配管', '電話機安裝'], '2026-12-30', '2026-12-30', 1, ['旭承']),
    t('tasks/a4', 'AP7', '韋智', '測PIM', ['PIM量測'], '2026-12-31', '2026-12-31', 1, ['慶日']),
    t('tasks_F25/b2', '', '恆邑', '物料運送', ['設備進場'], '2026-12-28', '2026-12-28', 1, ['雯欣']),
    t('tasks/a5', 'AP7', '明凱', '設備驗收', ['設備驗收'], '2027-01-04', '2027-01-06', 3, ['香雲']),
    t('tasks_F25/b3', 'F25', '金鐠鑼', '器材備料', ['跳線測試'], '2026-12-23', '2026-12-23', 1, ['承憲']),
    t('tasks_F25/c1', 'F22', '寰霈', '基地訊號', ['導波管線'], '2026-12-29', '2027-01-04', 5, ['怡霈']),
    t('tasks_F25/c2', 'F22', '領鋒', '吊掛作業', ['器具進場'], '2026-12-31', '2026-12-31', 1, ['語宸']),
    t('tasks_F25/c3', 'F22', '金鴻通', '機櫃安裝', ['設備安裝'], '2026-12-21', '2026-12-24', 4, ['昱凱']),
    t('tasks_F25/d1', '零廢', '和億', '物料運送', ['設備進場'], '2026-12-30', '2027-01-05', 5, ['旭承']),
    t('tasks_F25/d2', '零廢', '常祐', '測PIM', ['PIM量測'], '2026-12-31', '2026-12-31', 1, ['國展']),
    t('tasks_F25/d3', '零廢', '明凱', '設備驗收', ['設備驗收'], '2026-12-15', '2026-12-17', 3, ['香雲']),
]);
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
const write = data => localStorage.setItem(KEY, JSON.stringify(data));
const later = value => new Promise(resolve => setTimeout(resolve, 120, value));
const at = ref => `${ref.name}/${ref.id}`;
export const resetTrial = () => localStorage.removeItem(KEY);
export const initializeApp = () => ({}), getFirestore = () => ({}), getAuth = () => ({});
export const enableIndexedDbPersistence = () => Promise.resolve();
export const collection = (db, name) => name, doc = (db, name, id) => ({ name, id }), where = (...args) => args, query = (name, ...rules) => ({ name, rules });
export const serverTimestamp = () => new Date().toISOString();
export const getDoc = () => later({ exists: () => false, data: () => undefined });
export const getDocs = ({ name, rules }) => {
    const found = Object.entries(read()).filter(([path, d]) => path.split('/')[0] === name && rules.every(([field, op, value]) => op === '>=' ? d[field] >= value : d[field] <= value))
        .sort(([, a], [, b]) => a.endDate < b.endDate ? -1 : a.endDate > b.endDate ? 1 : 0);
    return later({ forEach: fn => found.forEach(([path, d]) => fn({ id: path.split('/')[1], data: () => d })) });
};
export const updateDoc = async (ref, changes) => { const data = read(); if (!data[at(ref)]) throw new Error('not-found'); data[at(ref)] = { ...data[at(ref)], ...changes }; write(data); return later(); };
export const setDoc = async (ref, value) => { if (ref.name !== 'settings') { const data = read(); data[at(ref)] = value; write(data); } else (globalThis.savedSettings ||= []).push(value); return later(); };
export const addDoc = async (name, value) => { const id = 'n' + Date.now(), data = read(); data[`${name}/${id}`] = value; write(data); return later({ id }); };
export const deleteDoc = async ref => { const data = read(); delete data[at(ref)]; write(data); return later(); };
export const signInWithEmailAndPassword = () => later(), signOut = () => later();
export const onAuthStateChanged = (auth, fn) => { setTimeout(fn, 100, { email: '試用' }); };
