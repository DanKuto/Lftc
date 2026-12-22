// 行事曆的樣式表 tailwind.css 由這個設定產生（取代以前在手機上即時編譯的 Tailwind CDN）。
// 改了 index.html 的 class 之後要重跑 ./build-css.sh，./check.sh 會檢查有沒有忘記。
module.exports = {
    content: ['./index.html'],
    theme: { extend: {
        fontFamily: { sans: ['"Noto Sans TC"', 'system-ui', 'sans-serif'], serif: ['"Noto Serif TC"', 'serif'], num: ['-apple-system', 'BlinkMacSystemFont', '"DM Sans"', '"Noto Sans TC"', 'sans-serif'] },
        colors: {
            ...Object.fromEntries(['paper', 'sheet', 'seal'].map(name => [name, `rgb(var(--${name}) / <alpha-value>)`])),
            stone: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map(step => [step, `rgb(var(--stone-${step}) / <alpha-value>)`]))
        }
    } }
};
