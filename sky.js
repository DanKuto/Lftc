const RAD = Math.PI / 180;
const DARK = '#2b2723', LIGHT = '#fffaf2';
export const TAIWAN = { lat: 23.9, lon: 120.7 };

const HILLS = [
    ['#b4c1c8', '#8496a0', '#43545e'], ['#d3b6bb', '#a98a95', '#5d4a58'], ['#d9aaa5', '#b98a8c', '#674f5b'], ['#c3cfa6', '#8fa67c', '#47593f'],
    ['#b3cda6', '#7ba37c', '#3a5a45'], ['#adc9a8', '#6c9a78', '#325a43'], ['#a6c9ab', '#5f9478', '#2b5345'], ['#bccb9f', '#83a077', '#3f573f'],
    ['#d9a877', '#b27a52', '#5f4132'], ['#dca273', '#ab6a4b', '#5a3a31'], ['#cbb091', '#94796a', '#4c4039'], ['#b9c4c8', '#8798a0', '#46565f']
];
const SUN = [[-1, '#e8452a'], [4, '#f9743a'], [12, '#ffb45e'], [28, '#ffe9bd'], [50, '#fff6e2']];
const SKY = [
    [-18, '#131a2c', '#28324c'], [-9, '#1d2640', '#453f60'], [-3, '#343a5c', '#8d5f6c'], [1, '#b9a9b4', '#f0b48e'],
    [8, '#a3c0d2', '#f6d9b4'], [25, '#85b4d6', '#e6e9e1'], [60, '#6fa8d4', '#d9e8ee']
];

export const KINDS = {
    clear: { grey: 0, cover: .03, sun: 1 }, partly: { grey: .06, cover: .4, sun: 1 }, overcast: { grey: .6, cover: .95, sun: 0 },
    fog: { grey: .5, cover: .4, sun: .35, fog: 1 }, drizzle: { grey: .6, cover: .9, sun: 0, rain: .3 }, rain: { grey: .75, cover: .95, sun: 0, rain: .6 },
    heavy: { grey: .9, cover: 1, sun: 0, rain: 1 }, storm: { grey: 1, cover: 1, sun: 0, rain: .85, storm: 1 }, snow: { grey: .45, cover: .85, sun: 0, snow: 1 }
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

const daysSinceJ2000 = date => date.getTime() / 86400000 - 10957.5;
const solarLongitude = date => {
    const d = daysSinceJ2000(date), g = (357.529 + .98560028 * d) * RAD;
    return (((280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g) - .0057 - .0048 * Math.sin((125 - .053 * d) * RAD)) % 360) + 360) % 360;
};

const equatorial = (lon, lat) => {
    const e = 23.439 * RAD, l = lon * RAD, b = lat * RAD;
    return { ra: Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) };
};

// path：從升起（0）到落下（1）走到哪裡；rising 是升起那一刻的中心仰角
function locateBody(date, { ra, dec }, { lat, lon }, rising) {
    const p = lat * RAD, ha = ((((18.697374558 + 24.06570982441908 * daysSinceJ2000(date)) * 15 + lon - ra / RAD + 180) % 360) + 360) % 360 - 180;
    const elevation = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha * RAD)) / RAD;
    const half = Math.acos(clamp((Math.sin(rising * RAD) - Math.sin(p) * Math.sin(dec)) / (Math.cos(p) * Math.cos(dec)), -1, 1)) / RAD;
    return { ha, elevation, isUp: Math.abs(ha) < half, path: (clamp(ha / half, -1, 1) + 1) / 2 };
}

export const sunAt = (date, place = TAIWAN) => locateBody(date, equatorial(solarLongitude(date), 0), place, -.833);

export function moonAt(date, place = TAIWAN) {
    const d = daysSinceJ2000(date), s = x => Math.sin(x * RAD);
    const M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.85 + 12.190749 * d, Ms = 357.529 + .98560028 * d;
    const lon = 218.316 + 13.176396 * d + 6.289 * s(M) + 1.274 * s(2 * D - M) + .658 * s(2 * D) + .214 * s(2 * M) - .186 * s(Ms) - .114 * s(2 * F);
    const lat = 5.128 * s(F) + .281 * s(M + F) + .278 * s(M - F) + .173 * s(2 * D - F);
    const moon = equatorial(lon, lat), sun = equatorial(solarLongitude(date), 0), at = locateBody(date, moon, place, .125);
    const cosElongation = Math.sin(sun.dec) * Math.sin(moon.dec) + Math.cos(sun.dec) * Math.cos(moon.dec) * Math.cos(sun.ra - moon.ra), across = Math.sqrt(1 - cosElongation ** 2);
    // 亮面朝向太陽：先算相對北方的角度，再轉成相對頭頂的角度
    const limb = Math.atan2(Math.cos(sun.dec) * Math.sin(sun.ra - moon.ra), Math.sin(sun.dec) * Math.cos(moon.dec) - Math.cos(sun.dec) * Math.sin(moon.dec) * Math.cos(sun.ra - moon.ra));
    const h = at.ha * RAD, q = Math.atan2(Math.sin(h), Math.tan(place.lat * RAD) * Math.cos(moon.dec) - Math.sin(moon.dec) * Math.cos(h)), tilt = limb - q;
    return { ...at, illuminated: (1 - cosElongation) / 2, light: [-Math.sin(tilt) * across, Math.cos(tilt) * across, -cosElongation], north: [Math.sin(q), Math.cos(q)] };
}

const ramp = (stops, x) => {
    const i = clamp(stops.findIndex(s => s[0] > x), 1, stops.length - 1), [a, b] = x >= stops.at(-1)[0] ? stops.slice(-2) : [stops[i - 1], stops[i]];
    return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])));
};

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

const unit = hex => rgb(hex).map(v => v / 255);
const SUN_RADIUS = .1, MOON_RADIUS = .088;
const spot = ({ path, elevation, isUp }, radius) => [.98 + path * .46, isUp ? clamp((elevation + .833) / 90) ** .45 : 0, radius];

export function skyState({ date, paper = [248, 244, 236], place = TAIWAN, kind: name = 'clear', wind = 8 }) {
    const month = date.getMonth(), kind = KINDS[name], sun = sunAt(date, place), moon = moonAt(date, place), c = colors(sun.elevation, month, kind);
    const scene = {
        top: unit(c.top), bottom: unit(c.bottom), back: unit(c.back), middle: unit(c.middle), front: unit(c.front),
        sunColor: unit(ramp(SUN, sun.elevation)),
        sunSpot: spot(sun, SUN_RADIUS), moonSpot: spot(moon, MOON_RADIUS), moonLight: moon.light, moonNorth: moon.north, paper: paper.map(v => v / 255), moonUp: +moon.isUp,
        sunUp: +sun.isUp, night: c.night, elevation: sun.elevation, clear: kind.sun, cover: kind.cover, gloom: kind.grey,
        rain: kind.rain || 0, snow: kind.snow || 0, fog: kind.fog || 0, storm: kind.storm || 0, wind, seed: month * 3.7 + 1
    };
    return { scene, ink: c.ink, halo: `0 0 7px ${c.ink === DARK ? 'rgba(255,250,242,.6)' : 'rgba(16,20,34,.6)'}`, samples: c.samples, gradient: `linear-gradient(${c.top}, ${c.bottom} 60%, rgb(${paper}) 86%)` };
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
