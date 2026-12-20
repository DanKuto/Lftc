const W = 372, H = 236, RAD = Math.PI / 180;
const DARK = '#2b2723', LIGHT = '#fffaf2';
export const TAIWAN = { lat: 23.9, lon: 120.7 };

const HILLS = [
    ['#b4c1c8', '#8496a0', '#43545e'], ['#d3b6bb', '#a98a95', '#5d4a58'], ['#d9aaa5', '#b98a8c', '#674f5b'], ['#c3cfa6', '#8fa67c', '#47593f'],
    ['#b3cda6', '#7ba37c', '#3a5a45'], ['#a9c6ae', '#6f9c86', '#33594d'], ['#9fc6c0', '#5f9794', '#2a5256'], ['#bccb9f', '#83a077', '#3f573f'],
    ['#d9a877', '#b27a52', '#5f4132'], ['#dca273', '#ab6a4b', '#5a3a31'], ['#cbb091', '#94796a', '#4c4039'], ['#b9c4c8', '#8798a0', '#46565f']
];
const NOON_SUN = ['#c65a40', '#d9776a', '#e08f86', '#ecb35e', '#efbf5f', '#f1c65f', '#f1bd4e', '#eeb04c', '#dd7a41', '#d4653a', '#cb5f3e', '#c65a40'];
const SKY = [
    [-18, '#131a2c', '#28324c'], [-9, '#1d2640', '#453f60'], [-3, '#343a5c', '#8d5f6c'], [1, '#b9a9b4', '#f0b48e'],
    [8, '#bccbd2', '#f3d7b4'], [25, '#bdd7e0', '#efe9da'], [60, '#a9d0e2', '#e4efee']
];
const TERMS = ['春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至', '小暑', '大暑', '立秋', '處暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '驚蟄'];

export const KINDS = {
    clear: { grey: 0, clouds: 0, sun: 1 }, partly: { grey: .12, clouds: 3, sun: 1 }, overcast: { grey: .6, clouds: 6, sun: 0 },
    fog: { grey: .55, clouds: 0, sun: .35 }, drizzle: { grey: .6, clouds: 5, sun: 0, drops: 26 }, rain: { grey: .75, clouds: 6, sun: 0, drops: 60 },
    heavy: { grey: .9, clouds: 7, sun: 0, drops: 110 }, storm: { grey: 1, clouds: 7, sun: 0, drops: 90, bolt: true }, snow: { grey: .5, clouds: 5, sun: 0, flakes: 46 }
};
const CODES = {
    0: ['晴', 'clear'], 1: ['晴時多雲', 'partly'], 2: ['多雲', 'partly'], 3: ['陰', 'overcast'], 45: ['有霧', 'fog'], 48: ['有霧', 'fog'],
    51: ['毛毛雨', 'drizzle'], 53: ['毛毛雨', 'drizzle'], 55: ['細雨', 'drizzle'], 56: ['凍雨', 'drizzle'], 57: ['凍雨', 'drizzle'],
    61: ['小雨', 'drizzle'], 63: ['下雨', 'rain'], 65: ['大雨', 'heavy'], 66: ['凍雨', 'rain'], 67: ['凍雨', 'heavy'],
    71: ['小雪', 'snow'], 73: ['下雪', 'snow'], 75: ['大雪', 'snow'], 77: ['飄雪', 'snow'], 80: ['陣雨', 'rain'], 81: ['陣雨', 'rain'], 82: ['強陣雨', 'heavy'],
    85: ['陣雪', 'snow'], 86: ['陣雪', 'snow'], 95: ['雷雨', 'storm'], 96: ['雷雨冰雹', 'storm'], 99: ['雷雨冰雹', 'storm']
};
export const describeCode = code => { const [label, kind] = CODES[code] || ['天氣不明', 'partly']; return { label, kind }; };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lum = h => rgb(h).map(v => v / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const random = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const daysSinceJ2000 = date => date.getTime() / 86400000 - 10957.5;
const solarLongitude = date => {
    const d = daysSinceJ2000(date), g = (357.529 + .98560028 * d) * RAD;
    return (((280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g) - .0057 - .0048 * Math.sin((125 - .053 * d) * RAD)) % 360) + 360) % 360;
};

export function sunAt(date, { lat, lon } = TAIWAN) {
    const d = daysSinceJ2000(date), L = solarLongitude(date) * RAD, e = 23.439 * RAD, p = lat * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ha = ((((18.697374558 + 24.06570982441908 * d) * 15 + lon - ra + 180) % 360) + 360) % 360 - 180;
    const elevation = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha * RAD)) / RAD;
    const half = Math.acos(clamp((Math.sin(-.833 * RAD) - Math.sin(p) * Math.sin(dec)) / (Math.cos(p) * Math.cos(dec)), -1, 1)) / RAD;
    const isDay = Math.abs(ha) < half;
    return { elevation, isDay, progress: isDay ? (ha + half) / (2 * half) : ((ha - half + 360) % 360) / (360 - 2 * half) };
}

export function solarTerms(year, month) {
    const found = {}, step = day => Math.floor(solarLongitude(new Date(Date.UTC(year, month, day) - 8 * 3600000)) / 15);
    for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++) if (step(day) !== step(day + 1)) found[day] = TERMS[step(day + 1)];
    return found;
}

function colors(elevation, month, kind) {
    const i = clamp(SKY.findIndex(s => s[0] > elevation), 1, SKY.length - 1), e = clamp(elevation, SKY[0][0], SKY.at(-1)[0]);
    const a = SKY[elevation > SKY.at(-1)[0] ? SKY.length - 2 : i - 1], b = SKY[elevation > SKY.at(-1)[0] ? SKY.length - 1 : i], t = (e - a[0]) / (b[0] - a[0]);
    const night = clamp((3 - elevation) / 10), { grey } = kind;
    const overcast = mix(mix('#d3d8d8', '#aab4b8', grey), mix('#262d3a', '#1c222d', grey), clamp((2 - elevation) / 5));
    const top = mix(mix(a[1], b[1], t), overcast, grey), bottom = mix(mix(a[2], b[2], t), mix(overcast, night > .5 ? '#39404d' : '#e3e4e0', .45), grey);
    const shade = (hill, haze) => mix(mix(mix(hill, '#7c878b', grey * .45), bottom, haze), '#121827', night * .62);
    const [back, middle, front] = HILLS[month];
    const samples = [0, .2, .4, .6].map(k => mix(top, bottom, k));
    const worst = ink => Math.min(...samples.map(s => contrast(ink, s)));
    return { top, bottom, night, back: shade(back, .25), middle: shade(middle, .08), front: shade(front, 0), ink: worst(DARK) >= worst(LIGHT) ? DARK : LIGHT, samples };
}

const ridge = (y, a, f, p) => {
    let d = `M0 ${H}`;
    for (let x = 0; x <= W; x += 6) d += `L${x} ${(y + Math.sin(x * f + p) * a + Math.sin(x * f * 2.3 + p * 2) * a * .42 + Math.sin(x * f * 5.1 + p) * a * .13).toFixed(1)}`;
    return d + `L${W} ${H}Z`;
};
const crane = (x, y, s, color, opacity, night) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${color}" stroke-opacity="${opacity}" fill="none" stroke-width="1.3"><path d="M0 0V-92M6 0V-92M0 0L6-12L0-24L6-36L0-48L6-60L0-72L6-84M-26-92H86M-26-92V-84H-14V-92M3-108L86-92M3-108L-26-92M3-92V-108M62-92V-58M58-58H66V-52H58Z"/>${night > .5 ? '<g stroke="none" fill="#f0664a"><circle cx="3" cy="-109" r="2.2"/><circle cx="86" cy="-92" r="1.8"/></g>' : ''}</g>`;

function moon(date, x, y, r, opacity) {
    const phase = ((((daysSinceJ2000(date) - 5.26) / 29.530588) % 1) + 1) % 1, k = Math.cos(phase * 2 * Math.PI), waxing = phase < .5;
    const lit = `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${(k > 0) === waxing ? 0 : 1} 0 ${-r}Z`;
    return `<g transform="translate(${x} ${y}) rotate(-18)" opacity="${opacity}"><circle r="${r}" fill="#fff6dd" opacity=".1"/><path d="${lit}" fill="#f7edcf"/></g>`;
}

export function renderSky({ date, month, place = TAIWAN, kind: name = 'clear', wind = 8 }) {
    const kind = KINDS[name], sun = sunAt(date, place), c = colors(sun.elevation, month, kind), rnd = random(month * 97 + 11);
    const x = 208 + sun.progress * 130, y = 158 - Math.sin(sun.progress * Math.PI) * 78;
    const clock = date.getTime() / 1000;
    let stars = '', clouds = '', fall = '';
    for (let i = 0; i < 46; i++) stars += `<circle cx="${(rnd() * W).toFixed(1)}" cy="${(rnd() * 130).toFixed(1)}" r="${(.4 + rnd() * .8).toFixed(2)}" opacity="${(.35 + rnd() * .6).toFixed(2)}"/>`;
    const cloudColor = mix(mix('#ffffff', '#8f9a9f', kind.grey * .75), '#333b4b', c.night * .88);
    for (let i = 0; i < kind.clouds; i++) {
        const s = .75 + rnd() * .7, cx = kind.clouds > 3 ? (i / kind.clouds) * 400 - 20 : 190 + i * 62, cy = 34 + rnd() * (kind.clouds > 3 ? 36 : 62), time = 50 + rnd() * 40;
        clouds += `<g class="sky-drift" style="animation-duration:${time.toFixed(0)}s;animation-delay:-${(clock % (time * 2)).toFixed(0)}s"><g transform="translate(${cx.toFixed(0)} ${cy.toFixed(0)}) scale(${s.toFixed(2)})" fill="${cloudColor}" opacity="${cx < 170 ? .45 : .82}"><ellipse cx="0" cy="8" rx="46" ry="11"/><circle cx="-14" cy="0" r="14"/><circle cx="8" cy="-5" r="18"/><circle cx="26" cy="3" r="11"/></g></g>`;
    }
    const pair = body => `<g>${body}</g><g transform="translate(0 ${-H})">${body}</g>`;
    if (kind.drops) {
        let drops = '';
        for (let i = 0; i < kind.drops; i++) { const len = 7 + rnd() * 9, dx = rnd() * (W + 160) - 80, dy = rnd() * H; drops += `M${dx.toFixed(0)} ${dy.toFixed(0)}v${len.toFixed(0)}`; }
        fall = `<g transform="rotate(${clamp(wind * .7, 4, 26).toFixed(0)} ${W / 2} ${H / 2})"><g class="sky-fall" style="animation-duration:${name === 'drizzle' ? 1.1 : name === 'rain' ? .75 : .55}s"><g stroke="${c.night > .5 ? '#b9c9da' : '#f7fbfc'}" stroke-width="${name === 'drizzle' ? .8 : 1.1}" stroke-linecap="round" opacity="${c.night > .5 ? .5 : .75}">${pair(`<path d="${drops}"/>`)}</g></g></g>`;
    }
    if (kind.flakes) {
        let flakes = '';
        for (let i = 0; i < kind.flakes; i++) flakes += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(1 + rnd() * 1.8).toFixed(1)}"/>`;
        fall = `<g class="sky-fall" style="animation-duration:9s"><g fill="#fff" opacity=".85">${pair(flakes)}</g></g>`;
    }
    const fog = name === 'fog' ? [96, 128, 160].map((fy, i) => `<rect class="sky-drift" style="animation-duration:${40 + i * 12}s" x="-60" y="${fy}" width="${W + 120}" height="26" rx="13" fill="${mix('#f2f1ec', '#4a5160', c.night)}" opacity=".5" filter="url(#sky-blur)"/>`).join('') : '';
    const steel = haze => mix(mix(c.front, c.bottom, haze), '#93a0b5', c.night * .55);
    const body = sun.isDay
        ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="60" fill="#fff3d6" opacity="${.18 * kind.sun}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="33" fill="${mix('#cf5a3c', NOON_SUN[month], clamp(sun.elevation / 35))}" opacity="${.95 * kind.sun}"/>`
        : moon(date, x.toFixed(1), y.toFixed(1), 21, kind.sun);
    const svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="sky-bg" x2="0" y2="1"><stop stop-color="${c.top}"/><stop offset=".8" stop-color="${c.bottom}"/></linearGradient>${[['b', c.back], ['m', c.middle]].map(([id, color]) => `<linearGradient id="sky-${id}" x2="0" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="${mix(color, c.bottom, .6)}"/></linearGradient>`).join('')}<filter id="sky-blur"><feGaussianBlur stdDeviation="7"/></filter><filter id="sky-grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .17 0 0 0 0 .14 0 0 0 .45 -.2"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#sky-bg)"/><g fill="#fff8e6" opacity="${(clamp((-sun.elevation - 5) / 7) * kind.sun).toFixed(2)}">${stars}</g>${body}${kind.bolt ? `<path class="sky-bolt" d="M262 62l-14 34h11l-9 32 25-42h-12l10-24z" fill="#ffe9a8"/>` : ''}<path d="${ridge(146, 17, .016, month + 1)}" fill="url(#sky-b)"/>${clouds}<path d="${ridge(172, 12, .021, (month + 1) * 1.7)}" fill="url(#sky-m)"/>${crane(216, 204, .9, steel(.1), .9, c.night)}${crane(312, 206, .58, steel(.25), .75, c.night)}${fog}${fall}<path d="${ridge(196, 4, .02, (month + 1) * .6 + 1)}" fill="${c.front}"/><rect width="${W}" height="${H}" filter="url(#sky-grain)" opacity=".3"/></svg>`;
    return { svg, ink: c.ink, front: c.front, samples: c.samples };
}

export async function fetchWeather({ lat, lon }) {
    const params = new URLSearchParams({
        latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 1,
        current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m', daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const { current, daily } = await res.json();
    return {
        ...describeCode(current.weather_code), temp: Math.round(current.temperature_2m), feels: Math.round(current.apparent_temperature), wind: current.wind_speed_10m,
        max: Math.round(daily.temperature_2m_max[0]), min: Math.round(daily.temperature_2m_min[0]), rainChance: daily.precipitation_probability_max[0], fetchedAt: Date.now()
    };
}

export function locate() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('unsupported'));
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolve({ lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) }),
            reject, { maximumAge: 1800000, timeout: 15000 }
        );
    });
}
