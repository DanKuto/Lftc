const TERRAIN = `
uniform float seed;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return v; }
float ridged(vec2 p) { float v = 0., a = .55; for (int i = 0; i < 5; i++) { v += a * (1. - abs(2. * noise(p) - 1.)); p = mat2(1.7, 1.1, -1.1, 1.7) * p + 3.1; a *= .48; } return v; }
float ridgeLine(float x, float i) {
    float s = seed * .37 + i * 5.7;
    if (i < .5) return .44 + .3 * (ridged(vec2(x * 1.25 + s, s)) - .55) + .03 * fbm(vec2(x * 14., s));
    if (i < 1.5) return .345 + .22 * (ridged(vec2(x * 1.7 + s, s)) - .55) + .022 * fbm(vec2(x * 18., s));
    return .262 + .12 * (fbm(vec2(x * 2.3 + s, s)) - .45) + .012 * fbm(vec2(x * 40., s)) + .009 * pow(noise(vec2(x * 130., s)), 2.);
}`;

const VERTEX = `#version 300 es
precision highp float;
in vec2 a; uniform vec3 sunSpot, moonSpot; uniform vec2 res; flat out vec2 sun, moon;
${TERRAIN}
// s.x：畫面左（東）到右（西）的 0–1；s.y：剛升起 0 到最高 1，剛升起時躲在山稜後面
vec2 place(vec3 s) {
    float aspect = res.x / res.y, x = 1.576 - aspect + s.x * aspect;
    float hidden = min(ridgeLine(x, 0.), min(ridgeLine(x - s.z, 0.), ridgeLine(x + s.z, 0.))) - s.z * 1.1;
    return vec2(x, mix(hidden, .86, s.y));
}
void main() { gl_Position = vec4(a, 0., 1.); sun = place(sunSpot); moon = place(moonSpot); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
flat in vec2 sun, moon;
uniform vec2 res;
uniform vec3 sunSpot, moonSpot, moonLight, paper;
uniform vec2 moonNorth;
uniform float time, sunUp, moonUp, night, elevation, clear, cover, gloom, rain, snow, fog, storm, wind;
vec2 key;
uniform vec3 top, bottom, sunColor, back, middle, front;
uniform sampler2D site, lights, grass, film;
uniform float filmOn; // 鯤化鵬影片的濃度（0 = 沒在播）

${TERRAIN}
float cloudField(vec2 p) {
    // 雲順著風往右飄，風越大飄越快，形狀也慢慢變
    vec2 q = vec2(p.x * 1.5 - time * (.02 + min(wind, 60.) * .0012), p.y * 2.9);
    q += .3 * vec2(fbm(q * 1.2 + seed), fbm(q * 1.2 + 9. + time * .012));
    return fbm(q * 1.75 + seed * 1.7);
}

vec3 stars(vec2 p) {
    vec3 c = vec3(0.);
    for (int i = 0; i < 3; i++) {
        float s = i == 0 ? 13. : i == 1 ? 34. : 74.; vec2 g = p * s + float(i) * 5.3, id = floor(g), f = fract(g) - .5; float h = hash(id + float(i) * 17.), big = pow(hash(id + 1.), 4.);
        if (h > (i == 0 ? .55 : .68)) {
            float d = length(f - (vec2(hash(id + 3.), hash(id + 8.)) - .5) * .7) / s, size = i == 0 ? mix(.0022, .0034, big) : i == 1 ? .0019 : .0015;
            float shine = exp(-d * d / (size * size)) * (i == 0 ? .85 + .5 * big : i == 1 ? .7 : .42) + (i == 0 ? exp(-d * 190.) * .3 * big : 0.);
            c += mix(vec3(.72, .83, 1.), vec3(1., .88, .7), hash(id + 5.)) * shine * (.78 + .22 * sin(time * (.8 + h * 2.2) + h * 60.));
        }
    }
    float band = exp(-pow((p.y - .95 + (p.x - .7) * .45) * 4.2, 2.));
    return c + band * vec3(.16, .17, .26) * pow(fbm(p * 5. + 4.), 1.6) * 1.5;
}

float sea(vec2 m, float x, float y, float rx, float ry) { return smoothstep(1.65, .3, length((m - vec2(x, y)) / vec2(rx, ry))); }
float crater(vec2 m, float x, float y, float size) { float d = length(m - vec2(x, y)); return exp(-d * d / (size * size)); }

// 月球正面：依實際位置畫月海，加上第谷、哥白尼等亮坑和輻射紋；y 朝月球北方
float moonface(vec2 m) {
    vec2 w = m + (vec2(fbm(m * 5. + 3.), fbm(m * 5. + 19.)) - .5) * .34;
    float dark = max(max(max(sea(w, -.25, .52, .31, .27), sea(w, .28, .46, .17, .17)), max(sea(w, .46, .15, .23, .18), sea(w, .83, .29, .08, .11))), max(max(sea(w, .73, -.08, .13, .2), sea(w, .54, -.27, .1, .11)), sea(w, -.68, .18, .24, .46)));
    dark = max(dark, max(max(sea(w, -.58, -.41, .11, .12), sea(w, -.25, -.34, .22, .17)), max(max(sea(w, -.4, -.13, .16, .12), sea(w, .06, .23, .1, .08)), sea(w, 0., .83, .42, .05) * .6)));
    vec2 t = m - vec2(-.14, -.68); float far = length(t), rays = pow(noise(vec2(atan(t.y, t.x) * 5.5, 2.)), 3.) * exp(-far * 1.5) * smoothstep(.04, .12, far);
    float bright = crater(m, -.14, -.68, .05) * .3 + crater(m, -.33, .17, .05) * .3 + crater(m, -.6, .14, .035) * .25 + crater(m, -.67, .4, .03) * .35 + rays * .4;
    float rough = (fbm(m * 9.) - .5) * .2 + (ridged(m * 8. + 4.) - .6) * .08;
    return clamp(.97 + rough - dark * (.3 + .1 * fbm(m * 6.)) + bright * .7, .3, 1.12);
}

vec3 land(vec3 base, vec2 p, float h, float i, vec3 haze, vec3 light) {
    vec2 q = vec2(p.x * (5. + i * 2.) + (h - p.y) * 3.2, (h - p.y) * (6. + i * 3.) + i * 9.), e = vec2(clamp((key.x - p.x) * 5., -1., 1.) * .07, -.06); // 光從哪邊來就往哪邊取樣；用連續的值，太陽正下方的山才不會出現一條直線
    float relief = clamp((ridged(q + seed) - ridged(q + seed + e)) * (2.3 + i * .5) + .5, 0., 1.3);
    float leaf = i > 1.5 ? .62 + .75 * fbm(p * vec2(95., 120.)) : .85 + .3 * fbm(p * 40.);
    vec3 c = base * leaf * mix(vec3(.56, .62, .72), light * .96, relief * mix(1., .45, gloom) * mix(1., .4, night));
    c = mix(c, vec3(.9, .93, .97) * mix(1., .3, night), snow * smoothstep(.35, .9, relief) * .75);
    float mist = smoothstep(.0, .17, h - p.y) * (.62 - i * .12) + .1 * fog;
    return mix(c, haze, clamp(mist * (.75 + .5 * fbm(vec2(p.x * 3. - time * .012, p.y * 9.))) + (2. - i) * .17, 0., .93));
}

float rainLayer(vec2 p, float s, float speed) {
    p.x += p.y * (.1 + wind * .012); vec2 g = vec2(p.x * 46. * s, p.y * 2.6 * s + time * speed); float c = hash(vec2(floor(g.x), 3.)); g.y += c * 11.;
    vec2 id = floor(g), f = fract(g); float on = step(1. - rain * .62, hash(id));
    return on * smoothstep(.16, .0, abs(f.x - .5)) * smoothstep(.0, .25, f.y) * smoothstep(.5, .25, f.y) * (.4 + .6 * hash(id + 2.));
}

float snowLayer(vec2 p, float s, float speed) {
    p.x += sin(p.y * 5. + time * .5 + s) * .02 + time * wind * .0012; vec2 g = vec2(p.x, p.y + time * speed) * s, id = floor(g), f = fract(g) - .5;
    vec2 o = (vec2(hash(id), hash(id + 4.)) - .5) * .6; return step(.5, hash(id + 9.)) * smoothstep(.17, .03, length(f - o));
}

void main() {
    vec2 uv = gl_FragCoord.xy / res.y, p = vec2(uv.x - res.x / res.y + 1.576, uv.y);
    float day = 1. - night, d = length(p - sun), warm = smoothstep(22., 0., elevation) * day;
    key = night < .7 ? sun : moonUp > .5 ? moon : vec2(1.2, .66);
    vec3 sky = mix(bottom, top, pow(smoothstep(.2, 1.02, p.y), .85));
    float flashTime = mod(time + 1.2, 9.), flash = storm * exp(-max(flashTime - 1., 0.) * 3.5) * step(1., flashTime);
    vec3 light = mix(mix(vec3(1.28, 1.24, 1.16), vec3(1.45, 1.05, .78), warm), vec3(.62, .74, 1.), night);

    float height = smoothstep(4., 28., elevation), low = 1. - height; vec2 ray = p - sun;
    float spokes = pow(.5 + .5 * sin(atan(ray.y, ray.x) * 9. + noise(vec2(atan(ray.y, ray.x) * 3., time * .05)) * 5.), 2.), rim = max(d - sunSpot.z * .85, 0.);
    float shine = exp(-d * 1.6) * (.1 + .22 * warm) * day + exp(-d * 5.) * mix(.5, .3, height) * day + (exp(-rim * 17.) * .62 + exp(-rim * 7.) * (.12 + .16 * spokes) * height) * sunUp;
    sky = 1. - (1. - min(sky, 1.)) * (1. - min(sunColor * shine * clear, 1.));
    float across = length(ray * vec2(1., 1. + .1 * low)) / sunSpot.z, disc = smoothstep(1., mix(.86, .97, low), across) * sunUp * clear;
    vec3 setting = mix(sunColor * vec3(.96, .72, .62), sunColor * vec3(1.05, 1.12, 1.1) + vec3(0., .06, .03), smoothstep(-.9, .9, ray.y / sunSpot.z));
    vec3 shining = mix(vec3(1.), vec3(1., .985, .9), across * across);
    sky = mix(sky, mix(setting * (1.04 - .12 * across * across), shining, height), disc);
    vec3 bare = sky;
    sky += stars(p) * smoothstep(.36, .5, p.y) * smoothstep(.3, .95, night) * clear;
    if (moonUp > .5) {
        vec2 m = (p - moon) / moonSpot.z; float r = dot(m, m), far = length(p - moon), full = .5 + .5 * moonLight.z;
        sky += vec3(.5, .56, .72) * (exp(-far * 8.) * .3 + exp(-far * 2.6) * .13) * full * night * clear;
        if (r < 1.) {
            vec2 face2 = vec2(dot(m, vec2(moonNorth.y, -moonNorth.x)), dot(m, moonNorth));
            float ground = moonface(face2), bump = (fbm(face2 * 13.) - .5) * .22, slope = dot(vec3(m, sqrt(1. - r)), moonLight);
            float lit = smoothstep(-.02, .2, slope + bump * smoothstep(.6, .0, slope)) * mix(.82, 1., smoothstep(0., .6, slope));
            vec3 tint = mix(vec3(1., .74, .46), vec3(1., .975, .92), smoothstep(.12, .5, moonSpot.y));
            vec3 face = mix(bare + (.02 + .035 * ground) * night, mix(bare + .28 * ground * (1. - bare), tint * ground, mix(.35, 1., night)), lit);
            sky = mix(sky, face, smoothstep(1., .95, r) * clear);
        }
    }

    float field = cloudField(p), edge = mix(.66, .2, cover), dens = smoothstep(edge, edge + .2, field + (p.y - .65) * .12);
    vec2 toward = normalize(key - p + .0001) * .055; float lit = clamp((field - cloudField(p + toward)) * 4.2 + .56, 0., 1.);
    vec3 cloudLight = mix(mix(vec3(1.03), bottom, .18) * mix(vec3(1.), vec3(1.06, .86, .72), warm), vec3(.36, .41, .54), night);
    vec3 cloudShade = mix(mix(top, vec3(.62, .66, .72), .45), vec3(.075, .09, .15), night);
    cloudLight = mix(cloudLight, mix(vec3(.74, .77, .79), vec3(.19, .21, .27), night), gloom * .85);
    cloudShade = mix(cloudShade, mix(vec3(.47, .51, .55), vec3(.065, .075, .11), night), gloom * .85);
    vec3 cloud = mix(cloudShade, cloudLight, lit) + sunColor * exp(-d * 4.) * (1. - dens) * clear * .5 * day;
    cloud += vec3(.55, .6, .8) * flash * exp(-length(p - vec2(1.15, .82)) * 2.4) * (.5 + field);
    sky = mix(sky, cloud, dens * smoothstep(.2, .44, p.y) * mix(.9, .97, cover));
    float boltX = 1.13 + (fbm(vec2(p.y * 7., floor((time + 1.2) / 9.) * 3.)) - .5) * .34;
    sky += vec3(.9, .92, 1.) * flash * smoothstep(.006, .0, abs(p.x - boltX)) * smoothstep(.8, .74, p.y) + vec3(.4, .45, .7) * flash * exp(-abs(p.x - boltX) * 22.) * .35 * smoothstep(.85, .7, p.y);

    vec3 haze = mix(bottom, mix(vec3(.8, .83, .84), vec3(.13, .15, .21), night), gloom * .55) + sunColor * exp(-d * 2.2) * .16 * clear * day;
    vec3 col = sky;
    vec3 bases[3] = vec3[3](back, middle, mix(middle, front, .62));
    for (int i = 0; i < 3; i++) {
        float fi = float(i), h = ridgeLine(p.x, fi); float m = smoothstep(h + .003, h - .003, p.y); if (m > 0.) col = mix(col, land(bases[i], p, h, fi, haze, light), m);
    }

    float ground = .19 + .018 * fbm(vec2(p.x * 3. + seed, 2.)) + .02 * pow(noise(vec2(p.x * 160. + p.y * 60., 5.)), 3.);
    vec3 soil = front * (.72 + .4 * fbm(p * vec2(60., 130.))) * mix(1., .5, night) ;
    col = mix(col, min(soil, vec3(.42)), smoothstep(ground + .003, ground - .004, p.y));

    vec2 t = vec2((p.x + .4) / 2., p.y); vec4 s = texture(site, t); s.rgb /= max(s.a, .001);
    vec3 steel = mix(mix(front * .55, vec3(.97, .95, .91), pow(s.rgb, vec3(1.7))) * mix(vec3(1.), light, .6) * mix(1., .78, gloom), haze, .04 + .08 * gloom + .5 * fog);
    steel *= mix(1., .34, night); col = mix(col, steel, s.a);
    float lamps = smoothstep(6., -3., elevation) + gloom * .3; vec3 lamp = vec3(1., .74, .4);
    vec4 lit0 = texture(lights, t), glow = textureLod(lights, t, 3.5), wide = textureLod(lights, t, 5.5);
    col += lamp * (lit0.r + glow.r * .8 + wide.r * 1.1) * min(lamps, 1.);
    float blink = .35 + .65 * smoothstep(-.2, .9, sin(time * 2.)); col += vec3(1., .2, .12) * (lit0.g + glow.g * 2.6) * min(lamps, 1.) * blink;

    // 前景的芒草：越高的地方擺越多，一陣一陣順風擺
    if (p.y < .34) {
        float bend = pow(clamp(p.y / .27, 0., 1.), 2.), breeze = .004 + min(wind, 60.) * .0004, gust = .6 + .4 * sin(time * .37 + p.x * 1.3);
        float sway = ((sin(time * 1.7 - p.x * 6.) * .65 + sin(time * 2.9 - p.x * 17.) * .35) * gust + .5) * breeze * bend;
        vec4 g = texture(grass, vec2((p.x - sway + .4) / 2., p.y / .34)); g.rgb /= max(g.a, .001);
        vec3 blade = mix(mix(front * .55, vec3(.97, .95, .91), pow(g.rgb, vec3(1.7))) * mix(vec3(1.), light, .6) * mix(1., .78, gloom), haze, .04 + .08 * gloom + .5 * fog);
        col = mix(col, blade * mix(1., .34, night), g.a);
    }

    float drift = fbm(vec2(p.x * 2.2 - time * .02, p.y * 7. + time * .01));
    col = mix(col, haze * 1.03, clamp(fog * (.35 + .85 * drift) * smoothstep(.95, .3, p.y) + (rain * .22 + snow * .12) * smoothstep(.75, .2, p.y), 0., .9));


    if (rain > 0.) col += mix(vec3(.85, .9, .95), vec3(.42, .5, .62), night) * (rainLayer(p, 1., 5.2) * .34 + rainLayer(p + 3., 1.7, 6.6) * .22 + rainLayer(p + 7., 2.7, 8.) * .13) * smoothstep(.1, .3, p.y);
    if (snow > 0.) col = mix(col, mix(vec3(1.), vec3(.7, .76, .88), night), min(1., snowLayer(p, 13., .07) * .95 + snowLayer(p + 5., 24., .05) * .75 + snowLayer(p + 9., 42., .035) * .5));
    // 鯤化鵬的水墨影片：等比例放大蓋滿畫面（多出來的裁掉），畫面中心對齊
    if (filmOn > 0.) {
        float aspect = res.x / res.y, h = max(1., aspect / 1.75);
        vec2 v = vec2((p.x - 1.576 + aspect * .5) / (1.75 * h) + .5, (p.y - .5) / h + .5);
        col = mix(col, texture(film, v).rgb * mix(1., .55, night), filmOn);
    }

    float mist = smoothstep(mix(.33, .26, night), .15, p.y + (drift - .5) * .07 * smoothstep(.12, .2, p.y));
    col += (hash(gl_FragCoord.xy + fract(time)) - .5) * .022;
    col = mix(clamp(col, 0., 1.), paper, mist);
    outColor = vec4(clamp(col, 0., 1.), 1.);
}`;

const GRASS = .34;

export const STAGES = [{ value: 'frame', label: '鋼構' }, { value: 'cladding', label: '外牆' }, { value: 'nearly', label: '快完工' }, { value: 'done', label: '已建廠' }];

function drawSite(stage) {
    const k = 1100, canvases = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 2 * k, height: k })), contexts = canvases.map(c => c.getContext('2d'));
    const X = x => (x + .4) * k, Y = y => (1 - y) * k, OFF = '#000';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tone = v => `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`, lit = v => `rgb(${v * 255 | 0},0,0)`, BEACON = 'rgb(0,255,0)', RED = 'rgb(214,62,50)';
    const each = (color, glow, draw) => contexts.forEach((c, i) => { c.fillStyle = c.strokeStyle = i ? glow : color; draw(c); });
    const box = (x, y, w, h, color, glow = OFF) => each(color, glow, c => c.fillRect(X(x), Y(y + h), w * k, h * k));
    const line = (x1, y1, x2, y2, w, color) => each(color, OFF, c => { c.lineWidth = w * k; c.beginPath(); c.moveTo(X(x1), Y(y1)); c.lineTo(X(x2), Y(y2)); c.stroke(); });
    const dot = (x, y, r, color, glow) => each(color, glow, c => { c.beginPath(); c.arc(X(x), Y(y), r * k, 0, 7); c.fill(); });
    const shape = (points, color, glow = OFF) => each(color, glow, c => { c.beginPath(); points.forEach(([x, y]) => c.lineTo(X(x), Y(y))); c.fill(); });
    const lamp = (x, y, r = .0035) => dot(x, y, r, tone(.9), lit(1)), beacon = (x, y) => dot(x, y, .0045, tone(.4), BEACON);

    const finished = (x, y, w, h, floors, windows) => {
        box(x, y, w, h, tone(.54)); box(x + w, y, .022, h - .006, tone(.2)); box(x - .004, y + h - .007, w + .03, .008, tone(.78));
        for (let f = 0; f < floors; f++) {
            const fy = y + h * (f + .3) / floors; box(x, fy - .009, w, .002, tone(.3));
            for (let i = 0; i < windows; i++) { const on = rnd() > .42; box(x + w * (i + .22) / windows, fy, w * .58 / windows, h * .36 / floors, tone(on ? .3 : .2), on ? lit(.5 + rnd() * .45) : OFF); }
        }
    };
    const frame = (x, y, w, h, floors, bays) => {
        for (let f = 0; f <= floors; f++) { const fy = y + h * f / floors, short = f === floors ? .6 : 1; box(x, fy - .003, w * short, .006, tone(.5)); if (f < floors) for (let i = 0; i < bays; i++) if (rnd() > .6) box(x + w * i / bays, fy + .003, w / bays, h / floors - .006, tone(.16), rnd() > .6 ? lit(.22) : OFF); }
        for (let i = 0; i <= bays; i++) line(x + w * i / bays, y, x + w * i / bays, y + h * (i / bays > .62 ? (floors - 1) / floors : 1) + .012, .004, tone(.38));
        for (let i = 0; i < bays; i += 2) for (let f = 0; f < floors - 1; f++) line(x + w * i / bays, y + h * f / floors, x + w * (i + 1) / bays, y + h * (f + 1) / floors, .0013, tone(.45));
        scaffold(x, y, w, h * .8, bays * 3, floors * 2);
        for (let i = 0; i < bays; i += 2) lamp(x + w * (i + .5) / bays, y + h / floors - .009, .003);
    };
    const scaffold = (x, y, w, h, posts, decks) => {
        for (let i = 0; i <= posts; i++) line(x + w * i / posts, y, x + w * i / posts, y + h, .0009, tone(.66));
        for (let f = 0; f <= decks; f++) line(x - .004, y + h * f / decks, x + w + .004, y + h * f / decks, .001, tone(.66));
        for (let i = 0; i < posts; i += 3) line(x + w * i / posts, y, x + w * Math.min(posts, i + 3) / posts, y + h, .0007, tone(.6));
    };
    const tower = (x, y, h, s, dir, jib) => {
        const w = .0085 * s, thin = .0013 * s + .0002, shade = tone(.58), dark = tone(.26), step = .019 * s, cab = y + h;
        line(x - w, y, x - w, cab, thin * 1.6, shade); line(x + w, y, x + w, cab, thin * 1.6, dark);
        for (let t = y, i = 0; t < cab - step / 2; t += step, i++) { line(x - w, t, x + w, t, thin, shade); line(x + (i % 2 ? -w : w), t, x + (i % 2 ? w : -w), t + step, thin, shade); }
        const apex = cab + .085 * s, end = x + dir * jib, tail = x - dir * jib * .34, deep = .014 * s;
        box(x - .012 * s, cab - .004 * s, .024 * s, .009 * s, dark); box(dir > 0 ? x + .006 * s : x - .022 * s, cab - .006 * s, .016 * s, .02 * s, tone(.7), lit(.55));
        line(x - w, cab, x, apex, thin * 1.6, shade); line(x + w, cab, x, apex, thin * 1.6, shade);
        line(x, cab, end, cab + .004 * s, thin * 1.5, shade); line(x, cab + deep, end - dir * .03 * s, cab + deep, thin * 1.3, shade);
        const n = Math.round(jib / (.016 * s)); for (let i = 0; i < n; i++) { const a = x + dir * jib * i / n * .97, b = x + dir * jib * (i + 1) / n * .97; line(a, cab, (a + b) / 2, cab + deep, thin, shade); line((a + b) / 2, cab + deep, b, cab, thin, shade); }
        line(x, cab, tail, cab, thin * 2, shade); line(x, cab + deep * .6, tail, cab + deep * .6, thin, shade); box(Math.min(tail, tail + dir * .03 * s), cab - .022 * s, .03 * s, .026 * s, tone(.36));
        line(x, apex, x + dir * jib * .72, cab + deep, thin, shade); line(x, apex, x + dir * jib * .38, cab + deep, thin, shade); line(x, apex, tail, cab, thin, shade);
        const hook = x + dir * jib * .66, drop = cab - .13 * s; box(hook - .006 * s, cab - .006 * s, .012 * s, .006 * s, dark); line(hook, cab, hook, drop, thin * .7, tone(.3));
        line(hook, drop, hook - .016 * s, drop - .014 * s, thin * .7, dark); line(hook, drop, hook + .016 * s, drop - .014 * s, thin * .7, dark); box(hook - .02 * s, drop - .02 * s, .04 * s, .006 * s, tone(.6));
        beacon(x, apex + .003); beacon(end, cab + .006 * s); lamp(x + dir * .012 * s, cab - .01 * s, .0028);
    };

    const fab = (x, y, w, h, clad) => {
        const columns = 46, rows = 5, side = .035;
        shape([[x + w, y], [x + w + side, y], [x + w + side, y + h - .012], [x + w, y + h]], tone(clad < 1 ? .2 : .42));
        box(x, y, w, h, tone(.14), lit(.06));
        for (let i = 0; i <= 12; i++) line(x + w * i / 12, y, x + w * i / 12, y + h, .003, tone(.42));
        for (let f = 0; f <= rows; f++) line(x, y + h * f / rows, x + w, y + h * f / rows, .003, tone(.46));
        for (let i = 0; i < columns; i++) for (let f = 0; f < rows; f++) if (i / columns < clad - f * .035) box(x + w * i / columns, y + h * f / rows, w / columns + .0004, h / rows + .0004, tone([.93, .84, .7, .58][Math.min(3, rnd() * 4.6 | 0)]));
        if (clad >= 1) {
            box(x - .004, y + h - .004, w + side + .004, .009, tone(.96)); box(x, y, w, .018, tone(.36));
            for (let i = 0; i < 15; i++) box(x + w * (i + .2) / 15, y + .004, w * .6 / 15, .009, tone(.3), lit(.75));
            for (let i = 0; i < 11; i++) { const sx = x + .03 + i * .026; if (i % 4 === 3) box(sx, y + h + .004, .018, .014, tone(.62)); else { box(sx, y + h + .004, .0055, .032, tone(.8)); box(sx - .001, y + h + .033, .0075, .004, tone(.55)); } }
        } else { const from = x + w * Math.max(.04, clad - .1); scaffold(from, y, x + w - from, h + .012, 22, 8); for (let i = 0; i < 5; i++) lamp(from + (x + w - from) * i / 5, y + h * .5, .0028); }
    };
    const utility = (x, y, w, h, towers) => {
        box(x, y, w, h, tone(.93)); shape([[x + w, y], [x + w + .022, y], [x + w + .022, y + h - .008], [x + w, y + h]], tone(.5)); box(x - .003, y + h - .003, w + .025, .006, tone(1));
        box(x + w * .2, y + h * .56, w * .8, h * .2, tone(.3)); for (let i = 0; i < 12; i++) box(x + w * (.2 + i * .0667), y + h * .56, .0016, h * .2, tone(.9));
        box(x + w * .2, y, w * .8, h * .26, tone(.24), lit(.3)); for (let i = 0; i < 9; i++) box(x + w * (.2 + i * .1), y, .002, h * .26, tone(.85));
        for (let i = 0; i < 3; i++) box(x + w * .06, y + h * (.2 + i * .25), w * .09, .003, tone(.5));
        for (let i = 0; i < towers; i++) {
            const a = x + .006 + i * (w - .008) / 5, t = (w - .02) / 5, b = y + h + .003;
            box(a, b, t, .018, tone(.52)); shape([[a + .001, b + .018], [a + t - .001, b + .018], [a + t - .004, b + .036], [a + .004, b + .036]], tone(.72)); box(a + .003, b + .035, t - .006, .003, tone(.9)); line(a + t * .3, b, a + t * .3, b + .034, .0012, tone(.4));
        }
    };
    const office = (x, y, w, h, complete) => {
        const floors = 6; shape([[x + w, y], [x + w + .028, y], [x + w + .028, y + h - .01], [x + w, y + h]], 'rgb(92,116,134)', lit(.1));
        box(x, y, w, h, 'rgb(112,150,174)');
        for (let f = 0; f < floors; f++) { const fy = y + h * f / floors; for (let i = 0; i < 13; i++) { const on = rnd() > .34, b = rnd() * 34; box(x + w * i / 13 + .0007, fy + .008, w / 13 - .0014, h / floors - .009, `rgb(${108 + b | 0},${150 + b | 0},${178 + b | 0})`, on ? lit(.55 + rnd() * .4) : lit(.05)); } box(x, fy, w + .002, .0075, tone(.92)); }
        if (complete) {
            shape([[x - .012, y + h + .002], [x + w + .045, y + h + .002], [x + w + .04, y + h + .011], [x - .008, y + h + .011]], tone(1)); box(x - .01, y + h - .002, w + .05, .004, tone(.42));
            box(x - .026, y, .02, h + .03, tone(.3)); box(x - .032, y, .008, h + .036, RED, lit(.16)); box(x + w * .3, y, w * .4, .02, tone(.24), lit(.8)); box(x + w * .26, y + .02, w * .48, .004, tone(1));
        } else { box(x, y + h, w * .8, .006, tone(.5)); scaffold(x + w * .5, y, w * .56, h + .016, 10, 9); }
    };
    const tree = (x, s) => {
        line(x, .19, x, .2 + .03 * s, .003 * s, 'rgb(70,60,52)');
        for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, q = Math.sqrt(rnd()), g = .5 + rnd() * .5 + Math.sin(a) * q * .25; dot(x + Math.cos(a) * q * .021 * s, .2 + .038 * s + Math.sin(a) * q * .02 * s, .0052 * s, `rgb(${96 * g | 0},${138 * g | 0},${84 * g | 0})`, OFF); }
    };

    if (stage === 'frame') {
        tower(1.43, .2, .34, .72, -1, .24);
        finished(1.27, .2, .2, .105, 4, 13); box(1.3, .305, .05, .014, tone(.4)); box(1.4, .305, .03, .02, tone(.5));
        for (let i = 0; i < 4; i++) box(1.365 + i * .011, .305, .005, .034, tone(.6));
        frame(1.0, .2, .25, .16, 5, 8);
        tower(.965, .2, .46, 1.05, 1, .42);
        finished(.79, .2, .13, .062, 2, 10); box(.81, .262, .03, .01, tone(.5));
        tower(1.235, .2, .27, .6, 1, .2);
    } else if (stage === 'cladding') {
        tower(1.5, .2, .41, .74, -1, .26);
        frame(1.375, .2, .155, .18, 6, 5); fab(.965, .2, .345, .2, .56); utility(.765, .2, .155, .095, 0);
        tower(.945, .2, .46, 1.05, 1, .42);
    } else if (stage === 'nearly') {
        tower(1.345, .2, .41, .74, -1, .28);
        office(1.375, .2, .14, .205, false); fab(.965, .2, .345, .2, .9); utility(.765, .2, .155, .095, 3);
    } else {
        office(1.39, .2, .13, .215, true); fab(.965, .2, .34, .2, 1.2); utility(.765, .2, .155, .095, 5);
        box(.93, .238, .045, .012, tone(.85)); box(.93, .241, .045, .005, tone(.3), lit(.7));
    }
    if (stage === 'done') for (const [x, s] of [[.748, 1], [.79, .8], [.842, .9], [.9, .75], [.952, 1.05], [1.01, .8], [1.065, .95], [1.13, .75], [1.185, .9], [1.25, .8], [1.31, 1], [1.365, .85], [1.45, .6], [1.525, .8], [1.57, 1.1]]) tree(x, s);
    else {
        for (let x = .72; x < 1.6; x += .011) line(x, .188, x, .212, .0012, tone(.5)); line(.72, .211, 1.6, .211, .0014, tone(.6)); line(.72, .2, 1.6, .2, .001, tone(.5));
        box(.955, .2, .03, .02, tone(.55)); box(.987, .2, .012, .014, tone(.7)); lamp(1.0, .205, .002);
    }
    for (const x of [.75, .94, 1.12, 1.262, 1.5]) { line(x, .19, x, .262, .0018, tone(.3)); line(x, .262, x + .014, .264, .0016, tone(.3)); lamp(x + .014, .261, .0042); }

    // 芒草另外畫一張（只有下面 0.34 高），讓它可以在畫面上隨風擺動
    const field = Object.assign(document.createElement('canvas'), { width: 2 * k, height: Math.round(GRASS * k) }), g = field.getContext('2d'), G = y => (GRASS - y) * k;
    const stroke = (v, w, draw) => { g.strokeStyle = tone(v); g.lineWidth = w * k; g.beginPath(); draw(g); g.stroke(); };
    const blade = (x, h, lean) => stroke(.12 + rnd() * .34, .0012 + rnd() * .0012, c => { c.moveTo(X(x), G(0)); c.quadraticCurveTo(X(x + lean * .2), G(.12 + h * .7), X(x + lean), G(.12 + h)); });
    for (let i = 0; i < 1500; i++) { const x = -.4 + rnd() * 2, near = Math.min(1, Math.abs(x - .75) * 1.1 + .25); blade(x, (.055 + rnd() * .045) * (.75 + near * .35), (rnd() - .3) * .04); }
    for (let i = 0; i < 60; i++) {
        const x = i < 40 ? -.4 + Math.pow(rnd(), 1.6) * 1.05 : 1.36 + rnd() * .24, h = .08 + rnd() * .075, lean = .01 + rnd() * .03; blade(x, h, lean);
        for (let j = 0; j < 16; j++) { const t = j / 16; stroke(.62 + rnd() * .3, .0011, c => { c.moveTo(X(x + lean + t * .004), G(.12 + h - t * .03)); c.lineTo(X(x + lean + .006 + t * .008), G(.12 + h + .012 - t * .034)); }); }
    }
    return [...canvases, field];
}

export function createScene(canvas, stage) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    ['site', 'lights', 'grass'].forEach((name, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(program, name), unit);
        for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
    const build = next => drawSite(next).forEach((picture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
    });
    build(stage);
    // 影片用第 3 張貼圖，每格整張換掉，不做 mipmap
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(program, 'film'), 3);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    const locations = {}, set = (name, value) => {
        const at = locations[name] ??= gl.getUniformLocation(program, name);
        Array.isArray(value) ? gl[`uniform${value.length}f`](at, ...value) : gl.uniform1f(at, value);
    };
    return {
        build,
        update(values) { for (const name in values) set(name, values[name]); },
        // 鯤化鵬影片：在播就把這一格傳上去，沒在播就關掉
        film(video, alpha) {
            if (!video || alpha <= 0 || video.readyState < 2) { set('filmOn', 0); return; }
            gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
            set('filmOn', alpha);
        },
        draw(seconds) {
            const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            gl.viewport(0, 0, w, h); set('res', [w, h]); set('time', seconds); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

const FRAME = 1000 / 30;

const ease = x => x * x * (3 - 2 * x), clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, t) => a + (b - a) * t;

// ── 鯤化為鵬（《莊子．逍遙遊》）：開行事曆後隨機一個時間，大圖播一次 Dan 做的水墨影片 kun-peng.mp4（約 8 秒、無聲），
// 從宣紙淡入、海浪湧上來、鯤游過、化成大鵬飛走，最後淡回天空。網頁沒關就不再播（重新整理才會再排一次）。
// 影片開頁 8 秒後才下載（約 1 MB）；載不到、播不動（例如 iPhone 低耗電模式）就這次不播
const FILM = { src: 'kun-peng.mp4', first: [15, 60], fadeIn: .5, fadeOut: 1.2 };
function loadFilm() {
    const video = document.createElement('video');
    video.muted = true; video.defaultMuted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    video.preload = 'auto'; video.src = new URL(FILM.src, import.meta.url).href; video.load();
    return video;
}

function mountFilm() {
    let video = null, state = 'waiting', startAt = performance.now() + (FILM.first[0] + Math.random() * (FILM.first[1] - FILM.first[0])) * 1000;
    setTimeout(() => { video ??= loadFilm(); }, 8000);
    const play = () => { state = 'playing'; video.play().catch(() => { state = 'done'; }); };
    return {
        // 測試用：馬上播（天空預覽頁的按鈕可以重播）
        start() { video ??= loadFilm(); video.currentTime = 0; state = 'ready'; },
        // 畫面捲出去或切到背景時先暫停，回來再接著播
        hold() { if (state === 'playing') { video.pause(); state = 'held'; } },
        alpha(now) {
            if (state === 'waiting' && now >= startAt && video && video.readyState >= 3 && !video.error) { video.currentTime = 0; state = 'ready'; }
            if (state === 'ready') play();
            if (state === 'held') play();
            if (state !== 'playing') return 0;
            if (video.ended) { state = 'done'; return 0; }
            const t = video.currentTime, d = video.duration || 8;
            return ease(clamp01(t / FILM.fadeIn)) * (1 - ease(clamp01((t - d + FILM.fadeOut) / FILM.fadeOut)));
        },
        get video() { return video; }
    };
}

// ── 偶爾飛過的鳥群和白鷺鷥：畫在 WebGL 圖上面一層透明畫布，沒有鳥時什麼都不畫 ──
// 座標跟天空圖一樣：高度 1 = 畫面高度，y 往上增加
const TAU = Math.PI * 2;

// 像真的鳥那樣飛：連拍幾下、再張著翅膀滑翔一段；往下拍時身體被抬起來，往上收時翅尖往內折
function wingbeat(t, seed, { rate, flapShare, glide }) {
    const cycle = 2.4 + seed * 1.6, x = ((t + seed * 9.7) % cycle + cycle) % cycle, flapFor = cycle * flapShare;
    const phase = x * TAU * rate, flapping = x < flapFor, toGlide = ease(clamp01((x - flapFor + .25) / .35)), back = ease(clamp01((cycle - x) / .3));
    const blend = flapping ? 0 : Math.min(toGlide, back);
    const beat = Math.sin(phase), up = Math.cos(phase) > 0 ? Math.cos(phase) : 0;
    return { lift: lerp(beat, glide + Math.sin(t * 1.7 + seed * 5) * .05, blend), fold: up * (1 - blend), bob: lerp(-Math.cos(phase) * .1, -x * .02, blend) };
}

// 從後下方看的鳥：身體加左右兩段翅膀（上臂、翅尖）；w 是半邊翼展
function bird(c, w, beat) {
    const { lift, fold } = beat, wrist = [.48 - fold * .06, -lift * .32 - fold * .06], tip = [1 - fold * .38, -lift * .78 + fold * .3];
    c.beginPath();
    for (const side of [-1, 1]) {
        c.moveTo(side * .06 * w, -.04 * w); c.quadraticCurveTo(side * .3 * w, (wrist[1] - .12) * w, side * wrist[0] * w, wrist[1] * w);
        c.lineTo(side * tip[0] * w, tip[1] * w); c.lineTo(side * (wrist[0] - .04) * w, (wrist[1] + .07) * w); c.quadraticCurveTo(side * .26 * w, (wrist[1] * .4 + .08) * w, side * .06 * w, .06 * w);
    }
    c.fill();
    c.beginPath(); c.ellipse(0, .01 * w, .1 * w, .07 * w, 0, 0, TAU); c.fill();
}

const FLYERS = {
    birds: { size: .03, speed: .16, draw(c, u, t, a) {
        a.flock.forEach(([dx, dy, seed]) => {
            // 每隻鳥的位置會慢慢前後上下飄，隊形不會死板
            const x = (dx + Math.sin(t * .45 + seed * 4) * .6) * u, beat = wingbeat(t, seed, { rate: 4.2, flapShare: .5, glide: .28 });
            const y = (dy + Math.sin(t * .6 + seed * 3) * .5 + beat.bob) * u;
            c.save(); c.translate(x, y); c.scale(1, .82); bird(c, u, beat); c.restore();
        });
    } },
    // 白鷺鷥：側面看，翅膀又大又慢，脖子縮成 S、腳往後伸
    egret: { size: .085, speed: .09, white: true, draw(c, u, t, a) {
        const beat = wingbeat(t, a.seed, { rate: 1.6, flapShare: .72, glide: .15 }), lift = beat.lift, fold = beat.fold, y0 = beat.bob * .5 * u;
        const wing = (shade, depth) => {
            const wrist = [.02, -(lift * .3 + .02) * depth], tip = [-.42 + fold * .14, -(lift * .62 - fold * .18) * depth];
            c.fillStyle = shade; c.beginPath(); c.moveTo(.16 * u, y0 - .02 * u); c.quadraticCurveTo(.12 * u, y0 + (wrist[1] - .04) * u, wrist[0] * u, y0 + wrist[1] * u);
            c.quadraticCurveTo(-.2 * u, y0 + (wrist[1] + tip[1]) * .55 * u, tip[0] * u, y0 + tip[1] * u);
            c.quadraticCurveTo(-.26 * u, y0 + (tip[1] * .35 + .04) * u, -.2 * u, y0 + .01 * u); c.closePath(); c.fill(); c.stroke();
        };
        c.lineWidth = .02 * u; c.strokeStyle = 'rgba(70,68,64,.45)';
        wing('#e2ded6', .8);
        c.fillStyle = '#f8f6f0'; c.beginPath(); c.ellipse(0, y0, .32 * u, .085 * u, -.04, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(.22 * u, y0 - .02 * u); c.quadraticCurveTo(.34 * u, y0 + .06 * u, .38 * u, y0 - .05 * u); c.lineWidth = .06 * u; c.strokeStyle = '#f8f6f0'; c.stroke();
        c.fillStyle = '#f8f6f0'; c.beginPath(); c.arc(.39 * u, y0 - .06 * u, .055 * u, 0, TAU); c.fill();
        c.strokeStyle = '#d9a43a'; c.lineWidth = .03 * u; c.beginPath(); c.moveTo(.43 * u, y0 - .06 * u); c.lineTo(.6 * u, y0 - .04 * u); c.stroke();
        c.strokeStyle = '#3a3632'; c.lineWidth = .025 * u; c.beginPath(); c.moveTo(-.28 * u, y0 + .02 * u); c.lineTo(-.74 * u, y0 + .06 * u); c.stroke();
        c.strokeStyle = 'rgba(70,68,64,.45)'; c.lineWidth = .02 * u; wing('#fbfaf6', 1);
    } }
};

// ── 夜空小彩蛋：晚上看得到月亮時，每次開頁最多一次，從左往右飛過月亮前面（約 8 秒）──
// 兩個隨機挑一個：小飛碟（圓滾滾的小外星人坐在飛碟裡，飛到月亮前停一下揮手再走）、紙鶴群（發光的紙鶴領著幾隻小紙鶴排成一列）
// 都是原創造型。下雨、打雷、下雪、陰天（看不到月亮）不出現
const VISIT = { first: [25, 90], retry: 15, duration: 8 };

// 月亮在畫面上的位置（0–1，y 往上），跟 shader 的 place() 一樣的換算；山稜那段用約略值
const moonAt2d = scene => scene && scene.moonUp ? [scene.moonSpot[0], Math.min(.84, Math.max(.5, lerp(.35, .86, scene.moonSpot[1])))] : [.5, .68];

// 小飛碟：u 是飛碟半寬。順序：底下的光圈 → 小外星人 → 玻璃罩 → 飛碟本體 → 一圈小燈
function ufo(c, u, t, waving) {
    const pulse = .6 + .4 * Math.sin(t * 6);
    // 底下的光：淡淡的光錐加一圈亮環
    const cone = c.createLinearGradient(0, .2 * u, 0, 1.5 * u);
    cone.addColorStop(0, `rgba(255,236,160,${.32 * pulse})`); cone.addColorStop(1, 'rgba(255,236,160,0)');
    c.fillStyle = cone; c.beginPath(); c.moveTo(-.42 * u, .2 * u); c.lineTo(.42 * u, .2 * u); c.lineTo(.8 * u, 1.5 * u); c.lineTo(-.8 * u, 1.5 * u); c.closePath(); c.fill();
    c.save(); c.shadowColor = 'rgba(255,226,140,.9)'; c.shadowBlur = .35 * u;
    c.strokeStyle = `rgba(255,232,150,${.25 + .3 * pulse})`; c.lineWidth = .04 * u;
    c.beginPath(); c.ellipse(0, .62 * u, .58 * u, .11 * u, 0, 0, TAU); c.stroke(); c.restore();
    // 小外星人：圓滾滾的身體、兩個大眼睛、一根頭頂小天線
    const by = -.4 * u, hop = Math.sin(t * 3) * .015 * u;
    c.fillStyle = '#9fdcb6'; c.beginPath(); c.arc(0, by + hop, .27 * u, 0, TAU); c.fill();
    c.strokeStyle = '#6fae8a'; c.lineWidth = .035 * u; c.beginPath(); c.moveTo(0, by - .26 * u + hop); c.lineTo(.04 * u, by - .34 * u + hop); c.stroke();
    c.fillStyle = `rgba(255,214,120,${.7 + .3 * pulse})`; c.beginPath(); c.arc(.04 * u, by - .36 * u + hop, .045 * u, 0, TAU); c.fill();
    const blink = (t % 3.1) > 2.95 ? .15 : 1;
    for (const side of [-1, 1]) {
        c.fillStyle = '#2b2723'; c.beginPath(); c.ellipse(side * .1 * u, by - .02 * u + hop, .065 * u, .085 * u * blink, 0, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(side * .1 * u + .02 * u, by - .05 * u + hop, .022 * u, 0, TAU); c.fill();
    }
    c.fillStyle = 'rgba(240,130,130,.55)'; for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * .19 * u, by + .07 * u + hop, .04 * u, .025 * u, 0, 0, TAU); c.fill(); }
    c.strokeStyle = '#2b2723'; c.lineWidth = .025 * u; c.beginPath(); c.arc(0, by + .07 * u + hop, .05 * u, .15 * Math.PI, .85 * Math.PI); c.stroke();
    // 揮手：右手舉高左右搖；沒在揮時手放身體旁邊
    const swing = waving * Math.sin(t * 11) * .5, ang = lerp(.4, -1.15, waving) + swing;
    const hx = .2 * u + Math.cos(ang) * .22 * u, hy = by + .05 * u + Math.sin(ang) * .22 * u + hop;
    c.lineCap = 'round'; c.beginPath(); c.moveTo(.18 * u, by + .06 * u + hop); c.lineTo(hx, hy);
    c.strokeStyle = '#6fae8a'; c.lineWidth = .1 * u; c.stroke(); c.strokeStyle = '#9fdcb6'; c.lineWidth = .065 * u; c.stroke();
    c.fillStyle = '#9fdcb6'; c.strokeStyle = '#6fae8a'; c.lineWidth = .02 * u; c.beginPath(); c.arc(hx, hy, .06 * u, 0, TAU); c.fill(); c.stroke();
    // 玻璃罩
    const glass = c.createLinearGradient(0, -.8 * u, 0, 0);
    glass.addColorStop(0, 'rgba(200,230,255,.42)'); glass.addColorStop(1, 'rgba(160,200,235,.18)');
    c.fillStyle = glass; c.strokeStyle = 'rgba(230,244,255,.7)'; c.lineWidth = .03 * u;
    c.beginPath(); c.ellipse(0, -.06 * u, .46 * u, .74 * u, 0, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = .045 * u; c.beginPath(); c.ellipse(0, -.06 * u, .36 * u, .62 * u, 0, 1.15 * Math.PI, 1.42 * Math.PI); c.stroke();
    // 飛碟本體：上亮下暗的扁圓盤，中間一圈腰線
    const disc = c.createLinearGradient(0, -.2 * u, 0, .26 * u);
    disc.addColorStop(0, '#eef0f4'); disc.addColorStop(.5, '#b9c0cc'); disc.addColorStop(1, '#6e7686');
    c.fillStyle = disc; c.beginPath(); c.ellipse(0, .04 * u, u, .25 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#e2e5ec'; c.beginPath(); c.ellipse(0, -.03 * u, .62 * u, .1 * u, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(60,66,80,.55)'; c.lineWidth = .025 * u; c.beginPath(); c.ellipse(0, .06 * u, .96 * u, .15 * u, 0, .05 * Math.PI, .95 * Math.PI); c.stroke();
    // 一圈小燈：輪流亮
    const lamps = ['#ffd36e', '#8fe3ff', '#ff9fb8', '#ffd36e', '#8fe3ff', '#ff9fb8', '#ffd36e'];
    lamps.forEach((color, i) => {
        const a = .08 * Math.PI + i / (lamps.length - 1) * .84 * Math.PI, on = .35 + .65 * Math.max(0, Math.sin(t * 7 - i * .9));
        const x = Math.cos(a) * .82 * u, y = .06 * u + Math.sin(a) * .13 * u;
        c.save(); c.globalAlpha = on; c.shadowColor = color; c.shadowBlur = .25 * u; c.fillStyle = color;
        c.beginPath(); c.arc(x, y, .055 * u, 0, TAU); c.fill(); c.restore();
    });
}

// 紙鶴：側面、頭朝右；u 約是半個翼展。lift 1 = 翅膀抬最高、-1 = 壓到最低
function crane(c, u, lift, glow) {
    const light = glow ? '#fffaf0' : '#f6efe0', mid = glow ? '#f5e6c8' : '#e9dfca', dark = glow ? '#e2cca2' : '#d3c4a8';
    const poly = (fill, pts) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x * u, y * u) : c.moveTo(x * u, y * u)); c.closePath(); c.fill(); c.stroke(); };
    c.strokeStyle = `rgba(150,115,70,${.3 + .2 * glow})`; c.lineWidth = .022 * u; c.lineJoin = 'round';
    const tip = y => [-.04, y - (.16 + lift * .95)];
    poly(dark, [[-.22, -.05], [.2, -.05], tip(.06)]);                   // 遠邊翅膀
    poly(mid, [[-.08, 0], [-.74, -.58], [-.34, .08]]);                   // 尾巴（細長三角往後上翹）
    poly(mid, [[.08, 0], [.68, -.64], [.32, .08]]);                      // 脖子
    poly(light, [[.68, -.64], [.88, -.52], [.62, -.55]]);                // 頭：往前折下來的尖嘴
    poly(light, [[-.4, .02], [0, -.12], [.4, .02], [0, .16]]);           // 身體（菱形）
    c.beginPath(); c.moveTo(0, -.12 * u); c.lineTo(0, .16 * u); c.stroke(); // 身體中間的摺線
    const [tx, ty] = tip(0);
    poly(light, [[-.28, -.07], [.26, -.07], [tx + .04, ty]]);            // 近邊翅膀
    c.beginPath(); c.moveTo(-.01 * u, -.07 * u); c.lineTo((tx + .04) * u, ty * u); c.stroke(); // 翅膀中間的摺線
}

const NIGHT = {
    // 小飛碟：慢慢飛到月亮前面，停一下揮手，再加速飛走
    ufo: { size: .1, place(t, W, H, a) {
        const start = -1.4 * a.u, end = W + 1.4 * a.u, stop = Math.min(.85 * W, Math.max(.12 * W, a.moon[0] * W));
        let x, wave = 0, tilt;
        if (t < 3.2) { const k = t / 3.2; x = lerp(start, stop, 1 - (1 - k) ** 2); tilt = .14 * (1 - k); }
        else if (t < 4.9) { const k = (t - 3.2) / 1.7; x = stop + Math.sin(k * Math.PI) * .04 * a.u; wave = Math.sin(k * Math.PI) ** .5; tilt = Math.sin(t * 2.4) * .03; }
        else { const k = (t - 4.9) / 3.1; x = lerp(stop, end, k * k); tilt = .16 * k; }
        return { x, y: (1 - a.moon[1]) * H + Math.sin(t * 2.2) * .05 * a.u, tilt, wave };
    }, draw(c, u, t, a, at) { ufo(c, u, t, at.wave); } },
    // 紙鶴群：發光的領隊在前，後面一列小紙鶴，等速飛過，翅膀一下一下拍
    cranes: { size: .09, place(t, W, H, a) {
        const trail = (a.flock.at(-1)[0] + 1) * .7 * a.u, start = -1.2 * a.u, end = W + trail + 1.2 * a.u;
        return { x: lerp(start, end, t / VISIT.duration), y: (1 - a.moon[1]) * H + Math.sin(t * 1.3) * .25 * a.u, tilt: Math.sin(t * 1.3 + 1.2) * .05 };
    }, draw(c, u, t) {
        // 領隊後面的小光點
        for (let i = 0; i < 7; i++) {
            const k = ((t * 1.6 + i / 7) % 1), x = -(.5 + k * 2.4) * u, y = Math.sin(i * 2.3 + t * 3) * .18 * u + k * .1 * u;
            c.fillStyle = `rgba(255,224,150,${.7 * (1 - k)})`; c.beginPath(); c.arc(x, y, (.06 + .04 * (1 - k)) * u, 0, TAU); c.fill();
        }
        this.flock.forEach(([back, drop, phase], i) => {
            const s = .62 + .06 * Math.sin(phase * 7), x = -back * u, y = drop * u + Math.sin(t * 1.3 + i * .7) * .12 * u, lift = Math.sin(t * 5.2 - i * .55 + phase) * .85 + .1;
            c.save(); c.translate(x, y); c.scale(s, s);
            const halo = c.createRadialGradient(0, -.1 * u, 0, 0, -.1 * u, 1.1 * u);
            halo.addColorStop(0, 'rgba(255,226,160,.22)'); halo.addColorStop(1, 'rgba(255,226,160,0)');
            c.fillStyle = halo; c.beginPath(); c.arc(0, -.1 * u, 1.1 * u, 0, TAU); c.fill();
            crane(c, u, lift, 0); c.restore();
        });
        // 領隊：大一點、帶暖光
        const halo = c.createRadialGradient(0, -.15 * u, 0, 0, -.15 * u, 2 * u), pulse = .85 + .15 * Math.sin(t * 2.6);
        halo.addColorStop(0, `rgba(255,222,140,${.55 * pulse})`); halo.addColorStop(.45, `rgba(255,214,130,${.2 * pulse})`); halo.addColorStop(1, 'rgba(255,214,130,0)');
        c.fillStyle = halo; c.beginPath(); c.arc(0, -.15 * u, 2 * u, 0, TAU); c.fill();
        c.save(); c.shadowColor = 'rgba(255,220,140,.95)'; c.shadowBlur = .6 * u; crane(c, u, Math.sin(t * 4.6) * .85 + .1, 1); c.restore();
    } }
};

function mountFlyers(canvas) {
    const layer = document.createElement('canvas'), c = layer.getContext('2d');
    Object.assign(layer.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    layer.setAttribute('aria-hidden', 'true'); canvas.after(layer);
    let flyer = null, nextAt = performance.now() + 12000 + Math.random() * 13000, drawn = false, waiting = null;
    let visitAt = performance.now() + (VISIT.first[0] + Math.random() * (VISIT.first[1] - VISIT.first[0])) * 1000, visited = false;
    const start = (name, now, scene) => {
        if (NIGHT[name]) {
            flyer = { name, kind: NIGHT[name], night: true, born: now, moon: moonAt2d(scene), seed: Math.random(),
                flock: Array.from({ length: 4 + Math.floor(Math.random() * 3) }, (_, i) => [1.5 + i * 1.55, .18 + i * .16 + (Math.random() - .5) * .12, Math.random() * TAU]) };
            return;
        }
        const kind = FLYERS[name], count = 3 + Math.floor(Math.random() * 5);
        flyer = { name, kind, dir: Math.random() < .5 ? 1 : -1, born: now, y: .5 + Math.random() * (name === 'birds' ? .28 : .14), seed: Math.random(),
            flock: Array.from({ length: count }, (_, i) => [-i * (2.2 + Math.random() * 1.4), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (1.1 + Math.random() * .8), Math.random()]) };
    };
    return {
        // 測試用：下一格就叫出來（白天也可以）
        spawn(name) { if (FLYERS[name] || NIGHT[name]) waiting = name; },
        draw(now, scene, busy) {
            if (waiting) { start(waiting, now, scene); waiting = null; }
            if (!flyer && now >= nextAt) {
                if (scene.night < .5 && !(scene.rain > .2 || scene.storm > 0 || scene.snow > 0)) start(Math.random() < .65 ? 'birds' : 'egret', now);
                nextAt = now + 50000 + Math.random() * 70000;
            }
            // 夜空小彩蛋：時間到了但條件不合（白天、沒月亮、下雨、鯤鵬正在播…）就過一陣子再看，出現過一次就不再出現
            if (!flyer && !visited && now >= visitAt) {
                if (!busy && scene.night >= .5 && scene.moonUp && scene.clear > 0 && !(scene.rain > .2 || scene.storm > 0 || scene.snow > 0)) {
                    start(Math.random() < .5 ? 'ufo' : 'cranes', now, scene); visited = true;
                } else visitAt = now + VISIT.retry * 1000;
            }
            if (!flyer) { if (drawn) { c.clearRect(0, 0, layer.width, layer.height); drawn = false; } return; }
            const ratio = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
            if (layer.width !== Math.round(W * ratio) || layer.height !== Math.round(H * ratio)) { layer.width = Math.round(W * ratio); layer.height = Math.round(H * ratio); }
            c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H);
            const t = (now - flyer.born) / 1000;
            if (flyer.night) {
                if (t > VISIT.duration) { flyer = null; return; }
                const { kind } = flyer, u = flyer.u = kind.size * H, at = kind.place(t, W, H, flyer);
                c.save(); c.translate(at.x, at.y); c.rotate(at.tilt); c.lineCap = c.lineJoin = 'round';
                kind.draw.call(flyer, c, u, t, flyer, at); c.restore(); drawn = true;
                return;
            }
            const { kind, dir } = flyer, u = kind.size * H, travelled = kind.speed * H * t, margin = u * (flyer.name === 'birds' ? 26 : 2);
            if (travelled > W + margin * 2) { flyer = null; return; }
            c.save(); c.translate(dir > 0 ? -margin + travelled : W + margin - travelled, (1 - flyer.y) * H); c.scale(dir, 1);
            c.fillStyle = c.strokeStyle = '#3a3530'; c.lineCap = c.lineJoin = 'round';
            kind.draw(c, u, t, flyer); c.restore(); drawn = true;
        }
    };
}

export function mountSky(canvas, values, stage = 'frame') {
    let scene = createScene(canvas, stage), visible = true, last = 0, showing = false;
    if (!scene) return null;
    const still = matchMedia('(prefers-reduced-motion: reduce)'), film = mountFilm(), flyers = mountFlyers(canvas);
    // 雲、芒草、鯤鵬、鳥、夜空小彩蛋都是裝飾：畫面捲出去、切到背景或系統設定「減少動態效果」就停
    const loop = now => {
        requestAnimationFrame(loop);
        if (!scene || !visible || document.hidden || still.matches) { film.hold(); return; }
        if (now - last < FRAME - 2) return;
        last = now;
        const alpha = film.alpha(now);
        if (alpha > 0 || showing) { scene.film(film.video, alpha); showing = alpha > 0; }
        scene.draw(now / 1000); flyers.draw(now, values, alpha > 0);
    };
    const redraw = () => { if (scene) { scene.update(values); scene.draw(performance.now() / 1000); } };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) film.hold(); });
    new ResizeObserver(redraw).observe(canvas);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); scene = null; });
    canvas.addEventListener('webglcontextrestored', () => { scene = createScene(canvas, stage); redraw(); });
    requestAnimationFrame(loop);
    return {
        update(next) { values = next; redraw(); },
        setStage(next) { stage = next; if (scene) { scene.build(stage); redraw(); } },
        // 測試用（天空預覽頁的按鈕）
        spawn(name) { name === 'beast' ? film.start() : flyers.spawn(name); }
    };
}
