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
uniform sampler2D site, lights, grass, beast;
uniform vec4 beastRect, beam; // beastRect：怪獸那張圖在畫面上的位置（x, y, 寬, 高）；beam：嘴巴位置、面向、光束強度
uniform float beastOn;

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
    vec3 magma = vec3(1., .42, .1);
    for (int i = 0; i < 3; i++) {
        // 怪獸走在最前面那層山的後面：先畫遠山和中間的山，再畫怪獸，最後畫前山把牠的腳遮住
        if (i == 2 && beastOn > .5) {
            vec2 bt = (p - beastRect.xy) / beastRect.zw;
            if (bt.x > 0. && bt.x < 1. && bt.y > 0. && bt.y < 1.) {
                vec4 b = texture(beast, bt); vec2 c = b.rg / max(b.a, .001);
                float grain = fbm(bt * vec2(70., 52.) + 3.), cells = ridged(bt * vec2(26., 20.) + 7.);
                vec3 stone = mix(vec3(.11, .1, .1), vec3(.68, .63, .57), c.r * (.78 + .32 * grain) - (cells - .6) * .1) * mix(vec3(1.), light, .7) * mix(1., .32, night);
                col = mix(col, mix(stone, haze, .07 + .5 * fog + .25 * gloom), b.a);
                col += magma * (b.g * 1.5 + textureLod(beast, bt, 3.).g * .9);
            }
        }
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

    if (beam.w > 0.) {
        // 光束：從嘴巴往前、稍微往上射，中心白金色、外圈橘紅，會抖動
        vec2 dv = normalize(vec2(beam.z, .16)), d = p - beam.xy; float along = dot(d, dv), side = abs(d.x * dv.y - d.y * dv.x);
        float w = .006 + .0025 * sin(time * 41. + along * 60.) + max(along, 0.) * .012;
        col *= 1. + vec3(.3, .14, .04) * beam.w * .6;
        if (along > 0.) col = mix(col, vec3(1., .5, .14), clamp(exp(-side / (w * 2.6)) * .75, 0., 1.) * smoothstep(0., .02, along) * beam.w) + vec3(1., .9, .65) * exp(-side * side / (w * w)) * 1.2 * smoothstep(0., .02, along) * beam.w;
        col += vec3(1., .6, .25) * exp(-length(d) * 26.) * beam.w;
    }

    float drift = fbm(vec2(p.x * 2.2 - time * .02, p.y * 7. + time * .01));
    col = mix(col, haze * 1.03, clamp(fog * (.35 + .85 * drift) * smoothstep(.95, .3, p.y) + (rain * .22 + snow * .12) * smoothstep(.75, .2, p.y), 0., .9));


    if (rain > 0.) col += mix(vec3(.85, .9, .95), vec3(.42, .5, .62), night) * (rainLayer(p, 1., 5.2) * .34 + rainLayer(p + 3., 1.7, 6.6) * .22 + rainLayer(p + 7., 2.7, 8.) * .13) * smoothstep(.1, .3, p.y);
    if (snow > 0.) col = mix(col, mix(vec3(1.), vec3(.7, .76, .88), night), min(1., snowLayer(p, 13., .07) * .95 + snowLayer(p + 5., 24., .05) * .75 + snowLayer(p + 9., 42., .035) * .5));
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
    ['site', 'lights', 'grass', 'beast'].forEach((name, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(program, name), unit);
        for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
    const build = next => drawSite(next).forEach((picture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
    });
    build(stage);
    gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    const locations = {}, set = (name, value) => {
        const at = locations[name] ??= gl.getUniformLocation(program, name);
        Array.isArray(value) ? gl[`uniform${value.length}f`](at, ...value) : gl.uniform1f(at, value);
    };
    return {
        build,
        update(values) { for (const name in values) set(name, values[name]); },
        // 怪獸：有就把這一格的圖傳上去，沒有就關掉
        beast(frame) {
            if (!frame) { set('beastOn', 0); set('beam', [0, 0, 1, 0]); return; }
            gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.canvas); gl.generateMipmap(gl.TEXTURE_2D);
            set('beastOn', 1); set('beastRect', frame.rect); set('beam', frame.beam);
        },
        draw(seconds) {
            const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            gl.viewport(0, 0, w, h); set('res', [w, h]); set('time', seconds); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

const FRAME = 1000 / 30;

// ── 偶爾經過的巨大怪獸（原創造型：岩石甲殼、頭上一對彎角、身上有熔岩裂紋）──
// 牠畫在一張小畫布上，R 是明暗、G 是發光的地方，交給 shader 放到前山後面；只有牠出現時才更新這張圖
const BEAST = { k: 400, w: 1, h: .7, height: .52, feet: .215, speed: .045, stride: .2 };
const ease = x => x * x * (3 - 2 * x), clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, t) => a + (b - a) * t;

// 一次出場的行程：走、（偶爾吼叫）、走到中間、蓄力、噴光束、收、走出去
function plan(aspect, dir, roar) {
    const span = aspect + .9, middle = span / 2, steps = [];
    const walk = to => { const from = steps.length ? steps.at(-1).to : 0; steps.push({ kind: 'walk', from, to, dur: (to - from) / BEAST.speed }); };
    const stay = (kind, dur) => steps.push({ kind, dur, from: steps.at(-1).to, to: steps.at(-1).to });
    if (roar === 'early') { walk(middle * .45); stay('roar', 2.8); }
    walk(middle); stay('charge', 4.2); stay('beam', 3.6); stay('recover', 1.3);
    if (roar === 'late') { walk(middle + (span - middle) * .5); stay('roar', 2.8); }
    walk(span);
    return { steps, span, dir, left: 1.576 - aspect - .45, total: steps.reduce((s, x) => s + x.dur, 0) };
}

// t 秒時的姿勢
function pose(trip, t) {
    let at = 0;
    for (const step of trip.steps) {
        if (t < at + step.dur || step === trip.steps.at(-1)) {
            const u = clamp01((t - at) / step.dur), d = lerp(step.from, step.to, u), p = { kind: step.kind, u, d, walk: d / BEAST.stride * Math.PI, lean: 0, crouch: 0, head: 0, mouth: 0, glow: .25, charge: 0, beam: 0, shake: 0 };
            if (step.kind === 'roar') { const r = Math.sin(Math.PI * Math.min(1, u * 1.15)); Object.assign(p, { head: -.6 * r, mouth: r, lean: -.16 * r, glow: .25 + .35 * r, shake: r * .004 * Math.sin(t * 70) }); }
            // 蓄力分兩段：先蹲低、頭往後仰，再讓喉嚨、胸口、角和裂紋一閃一閃越來越亮、身體發抖
            if (step.kind === 'charge') { const crouch = ease(clamp01(u / .35)), c = ease(clamp01((u - .2) / .8)), flicker = .8 + .2 * Math.sin(t * (20 + 30 * c)); Object.assign(p, { crouch: .07 * crouch, lean: -.1 * crouch, head: -.35 * crouch, mouth: .15 * c, glow: .25 + .75 * c * flicker, charge: c * flicker, shake: c * c * .0025 * Math.sin(t * 60) }); }
            if (step.kind === 'beam') { const b = clamp01(u * 8) * clamp01((1 - u) * 6), snap = ease(clamp01(u * 6)); Object.assign(p, { crouch: .07 * (1 - snap * .6), lean: lerp(-.1, .04, snap), head: lerp(-.35, -.08, snap), mouth: .85, glow: 1, charge: 1, beam: b, shake: b * .002 * Math.sin(t * 90) }); }
            if (step.kind === 'recover') Object.assign(p, { crouch: .028 * (1 - u), lean: .04 * (1 - u), head: -.08 * (1 - u), mouth: .85 * (1 - u), glow: lerp(1, .25, u), charge: 1 - u });
            return p;
        }
        at += step.dur;
    }
}

// 畫一格：面向右，腳在 (0, 0)，往上是負的；u 是身高（像素）。回傳嘴巴在畫布上的位置
// 造型：前傾、用後腿走、拖著長尾巴的岩石恐龍；頭上一對往前彎的角，身側有熔岩裂紋。背上沒有背板，蓄力時亮的是喉嚨、胸口和角
// R 是明暗（用漸層畫出立體感），G 是會發光的地方；岩石紋理在 shader 加
function drawBeast(c, u, p, t) {
    const tone = (v, g = 0) => `rgb(${clamp01(v) * 255 | 0},${clamp01(g) * 255 | 0},0)`, glow = g => tone(.3, g * p.glow);
    const shade = (x0, y0, x1, y1, a, b, g = 0) => { const s = c.createLinearGradient(x0 * u, y0 * u, x1 * u, y1 * u); s.addColorStop(0, tone(a, g)); s.addColorStop(1, tone(b, g)); return s; };
    const path = (draw, fill) => { c.fillStyle = fill; c.beginPath(); draw((x, y) => [x * u, y * u]); c.fill(); };
    const line = (pts, w, color) => { c.strokeStyle = color; c.lineWidth = w * u; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x * u, y * u)); c.stroke(); };
    const crack = (pts, w, g) => { line(pts, w * 1.8, tone(.22)); line(pts, w, glow(g)); };
    const walking = p.kind === 'walk', sway = Math.sin(t * 1.3) * .03 + (walking ? Math.sin(p.walk) * .025 : 0), hipY = -.52 + p.crouch;
    c.lineCap = c.lineJoin = 'round';

    // 後腿：大腿是一塊肌肉、小腿往後折、三趾腳掌；遠的那隻比較暗
    const leg = (x, phase, dark) => {
        const swing = walking ? Math.sin(phase) : 0, lift = walking ? Math.max(0, Math.cos(phase)) * .05 : 0;
        const knee = [x + .1 + swing * .07 + p.crouch * .9, hipY + .23 + p.crouch * .25 - lift * .3], ankle = [x - .03 + swing * .1, -.1 - lift], toe = [x + .06 + swing * .13, -lift];
        const k = dark ? .55 : 1;
        path(m => { c.moveTo(...m(ankle[0] - .035, ankle[1])); c.quadraticCurveTo(...m(knee[0] - .02, knee[1] + .06), ...m(knee[0] - .05, knee[1] - .02)); c.lineTo(...m(knee[0] + .05, knee[1] - .03)); c.quadraticCurveTo(...m(knee[0] + .03, knee[1] + .08), ...m(ankle[0] + .035, ankle[1] + .01)); c.closePath(); },
            shade(0, knee[1], 0, ankle[1], .48 * k, .3 * k));
        path(m => { c.moveTo(...m(ankle[0] - .04, ankle[1])); c.quadraticCurveTo(...m(ankle[0], ankle[1] - .03), ...m(ankle[0] + .04, ankle[1])); c.lineTo(...m(toe[0] + .02, toe[1] - .01)); c.lineTo(...m(toe[0] - .07, toe[1])); c.closePath(); }, tone(.32 * k));
        for (const d of [-.012, 0, .012]) line([[toe[0] - .01, toe[1] - .012 + d], [toe[0] + .07, toe[1] + d * 1.6]], .016, tone(.62 * k));
        path(m => { c.ellipse(...m(x + .05 + p.crouch * .4, hipY + .1), .12 * u, .16 * u, -.45 + p.crouch * 2, 0, Math.PI * 2); }, shade(x - .1, hipY, x + .12, hipY + .26, .4 * k, .22 * k));
        const hi = c.createRadialGradient((x - .01) * u, (hipY + .02) * u, 0, (x - .01) * u, (hipY + .02) * u, .17 * u); hi.addColorStop(0, `rgba(${.72 * k * 255 | 0},0,0,.85)`); hi.addColorStop(1, `rgba(${.72 * k * 255 | 0},0,0,0)`);
        path(m => c.ellipse(...m(x + .02, hipY + .06), .16 * u, .2 * u, -.35, 0, Math.PI * 2), hi);
        if (!dark) crack([[x - .04, hipY + .02], [x + .03, hipY + .1], [x + .02, hipY + .18], [knee[0] - .01, knee[1] - .02]], .009, .75);
    };
    const arm = (dark, swing) => {
        const k = dark ? .55 : 1, s = walking ? Math.sin(p.walk + swing) * .03 : 0;
        line([[.33, -.1], [.39 + s, -.02], [.43 + s, -.04]], .04, tone(.46 * k));
        for (const d of [-.01, .01]) line([[.43 + s, -.04], [.47 + s, -.02 + d]], .012, tone(.66 * k));
    };

    c.save(); c.translate(p.shake * u * 8, 0);
    leg(-.1, p.walk + Math.PI, true); arm(true, Math.PI);
    c.save(); c.translate(0, (hipY + (walking ? -Math.abs(Math.sin(p.walk)) * .012 : 0)) * u); c.rotate(p.lean);
    // 身體和尾巴（原點在屁股）：一整塊圓滑的輪廓，上亮下暗
    path(m => {
        c.moveTo(...m(-1, .02 + sway)); c.bezierCurveTo(...m(-.78, -.02 + sway * .7), ...m(-.5, -.12 + sway * .3), ...m(-.24, -.2));
        c.bezierCurveTo(...m(-.08, -.3), ...m(.12, -.3), ...m(.26, -.26)); c.bezierCurveTo(...m(.34, -.27), ...m(.38, -.31), ...m(.42, -.36));
        c.lineTo(...m(.56, -.3)); c.bezierCurveTo(...m(.56, -.18), ...m(.48, -.08), ...m(.4, -.02));
        c.bezierCurveTo(...m(.3, .1), ...m(.12, .15), ...m(-.06, .13)); c.bezierCurveTo(...m(-.3, .12), ...m(-.55, .06 + sway * .3), ...m(-1, .045 + sway)); c.closePath();
    }, shade(-.1, -.3, .05, .15, .74, .2));
    // 肚子比較淺的那條
    path(m => { c.moveTo(...m(.54, -.22)); c.bezierCurveTo(...m(.5, -.1), ...m(.36, .06), ...m(.1, .12)); c.quadraticCurveTo(...m(.3, .02), ...m(.42, -.1)); c.closePath(); }, tone(.46));
    // 上面亮、下面暗的光影，只蓋在已經畫好的身體上
    c.globalCompositeOperation = 'source-atop';
    const light = c.createLinearGradient(0, -.32 * u, 0, .16 * u);
    light.addColorStop(0, 'rgba(235,0,0,.45)'); light.addColorStop(.35, 'rgba(120,0,0,0)'); light.addColorStop(.7, 'rgba(20,0,0,.15)'); light.addColorStop(1, 'rgba(10,0,0,.6)');
    c.fillStyle = light; c.fillRect(-1.1 * u, -.4 * u, 1.8 * u, .6 * u); c.globalCompositeOperation = 'source-over';
    // 熔岩裂紋：沿著身側、尾巴
    crack([[-.7, .08 + sway * .8], [-.55, .04 + sway * .6], [-.45, .07 + sway * .5], [-.3, -.02 + sway * .3], [-.16, .0]], .011, .8);
    crack([[-.12, -.12], [-.02, -.05], [.06, -.12], [.16, -.06], [.22, -.12]], .012, 1); crack([[.06, -.12], [.08, -.18]], .008, .7);
    // 喉嚨和胸口：蓄力時越來越亮
    if (p.charge > .02) {
        c.globalAlpha = Math.min(1, p.charge * 1.5);
        path(m => { c.moveTo(...m(.54, -.26)); c.bezierCurveTo(...m(.53, -.16), ...m(.47, -.08), ...m(.4, -.03)); c.quadraticCurveTo(...m(.45, -.15), ...m(.48, -.27)); c.closePath(); }, tone(.5, p.charge));
        path(m => c.ellipse(...m(.3, -.02), .08 * u, .04 * u, -.5, 0, Math.PI * 2), tone(.45, p.charge * .8));
        c.globalAlpha = 1;
    }
    // 頭：從脖子往前伸，壓低；蓄力時往後仰，噴的時候往前
    c.save(); c.translate(.47 * u, -.33 * u); c.rotate(p.head); c.scale(1.3, 1.3);
    for (const [dx, v] of [[.025, .5], [0, .78]]) path(m => {
        c.moveTo(...m(.02 + dx, -.075)); c.bezierCurveTo(...m(-.01 + dx, -.16), ...m(.09 + dx, -.21), ...m(.19 + dx, -.2));
        c.bezierCurveTo(...m(.12 + dx, -.18), ...m(.08 + dx, -.13), ...m(.09 + dx, -.08)); c.closePath();
    }, shade(.1, -.08, .26, -.22, v, v + .15, p.charge * .75));
    c.fillStyle = tone(.85, Math.min(1, p.glow * 1.1 + p.charge * .5)); c.beginPath(); c.moveTo(.05 * u, 0); c.lineTo(.3 * u, 0); c.lineTo(.05 * u, (.02 + p.mouth * .13) * u); c.fill();
    c.save(); c.translate(.03 * u, .02 * u); c.rotate(p.mouth * .45);
    path(m => { c.moveTo(...m(-.03, -.01)); c.lineTo(...m(.25, -.008)); c.quadraticCurveTo(...m(.25, .03), ...m(.2, .04)); c.quadraticCurveTo(...m(.08, .065), ...m(-.03, .055)); c.closePath(); }, shade(0, -.01, 0, .06, .42, .24));
    for (let i = 0; i < 5; i++) path(m => { c.moveTo(...m(.07 + i * .036, -.008)); c.lineTo(...m(.082 + i * .036, -.03)); c.lineTo(...m(.094 + i * .036, -.008)); }, tone(.9));
    c.restore();
    path(m => {
        c.moveTo(...m(-.04, -.03)); c.bezierCurveTo(...m(-.03, -.09), ...m(.06, -.115), ...m(.14, -.105)); c.bezierCurveTo(...m(.22, -.095), ...m(.3, -.06), ...m(.335, -.025));
        c.quadraticCurveTo(...m(.34, .0), ...m(.31, .008)); c.lineTo(...m(.05, .012)); c.quadraticCurveTo(...m(-.02, .01), ...m(-.04, -.03)); c.closePath();
    }, shade(0, -.11, 0, .01, .7, .38));
    for (let i = 0; i < 5; i++) path(m => { c.moveTo(...m(.09 + i * .038, .008)); c.lineTo(...m(.1 + i * .038, .03)); c.lineTo(...m(.112 + i * .038, .008)); }, tone(.9));
    line([[.1, -.095], [.17, -.09], [.22, -.075]], .016, tone(.3));
    path(m => c.ellipse(...m(.165, -.062), .022 * u, .011 * u, -.15, 0, Math.PI * 2), tone(.25, Math.min(1, .5 + p.glow)));
    path(m => c.ellipse(...m(.3, -.035), .01 * u, .006 * u, 0, 0, Math.PI * 2), tone(.2));
    const m = c.getTransform(), mouth = [m.a * .33 * u + m.c * .02 * u + m.e, m.b * .33 * u + m.d * .02 * u + m.f];
    c.restore();
    c.restore();
    arm(false, 0); leg(.05, p.walk, false);
    c.restore();
    return mouth;
}

export function createBeast() {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    canvas.width = Math.round(BEAST.w * BEAST.k); canvas.height = Math.round(BEAST.h * BEAST.k);
    // trip 是一次出場；frameAt 給測試用，可以直接看某一秒
    const frameAt = (trip, t) => {
        const p = pose(trip, t), mid = trip.dir > 0 ? trip.left + p.d : trip.left + trip.span - p.d;
        const u = BEAST.height * BEAST.k, ox = canvas.width / 2, oy = canvas.height - .02 * BEAST.k;
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
        c.setTransform(trip.dir, 0, 0, 1, ox, oy); const [cx, cy] = drawBeast(c, u, p, t);
        // 嘴巴在畫布上的位置換回畫面座標
        const mx = mid - BEAST.w / 2 + cx / BEAST.k, my = BEAST.feet - .02 + (canvas.height - cy) / BEAST.k;
        return { canvas, pose: p, rect: [mid - BEAST.w / 2, BEAST.feet - .02, BEAST.w, BEAST.h], beam: [mx, my, trip.dir, p.beam] };
    };
    return { frameAt, plan: (aspect, dir = Math.random() < .5 ? 1 : -1, roar = Math.random() < .35 ? null : Math.random() < .5 ? 'early' : 'late') => plan(aspect, dir, roar) };
}

function mountBeast(canvas) {
    const beast = createBeast();
    let trip = null, born = 0, nextAt = performance.now() + 20000 + Math.random() * 20000;
    return {
        // 測試用（天空預覽頁的按鈕）：馬上叫牠出來
        spawn(now = performance.now()) { trip = beast.plan(canvas.clientWidth / canvas.clientHeight); born = now; },
        frame(now) {
            if (!trip && now >= nextAt) this.spawn(now);
            if (!trip) return null;
            const t = (now - born) / 1000;
            if (t > trip.total) { trip = null; nextAt = now + 180000 + Math.random() * 180000; return null; }
            return beast.frameAt(trip, t);
        }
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

function mountFlyers(canvas) {
    const layer = document.createElement('canvas'), c = layer.getContext('2d');
    Object.assign(layer.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    layer.setAttribute('aria-hidden', 'true'); canvas.after(layer);
    let flyer = null, nextAt = performance.now() + 12000 + Math.random() * 13000, drawn = false;
    const start = (name, now) => {
        const kind = FLYERS[name], count = 3 + Math.floor(Math.random() * 5);
        flyer = { name, kind, dir: Math.random() < .5 ? 1 : -1, born: now, y: .5 + Math.random() * (name === 'birds' ? .28 : .14), seed: Math.random(),
            flock: Array.from({ length: count }, (_, i) => [-i * (2.2 + Math.random() * 1.4), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (1.1 + Math.random() * .8), Math.random()]) };
    };
    return {
        spawn(name, now = performance.now()) { if (FLYERS[name]) start(name, now); },
        draw(now, scene) {
            if (!flyer && now >= nextAt) {
                if (scene.night < .5 && !(scene.rain > .2 || scene.storm > 0 || scene.snow > 0)) start(Math.random() < .65 ? 'birds' : 'egret', now);
                nextAt = now + 50000 + Math.random() * 70000;
            }
            if (!flyer) { if (drawn) { c.clearRect(0, 0, layer.width, layer.height); drawn = false; } return; }
            const ratio = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
            if (layer.width !== Math.round(W * ratio) || layer.height !== Math.round(H * ratio)) { layer.width = Math.round(W * ratio); layer.height = Math.round(H * ratio); }
            c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H);
            const { kind, dir } = flyer, u = kind.size * H, t = (now - flyer.born) / 1000, travelled = kind.speed * H * t, margin = u * (flyer.name === 'birds' ? 26 : 2);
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
    const still = matchMedia('(prefers-reduced-motion: reduce)'), beast = mountBeast(canvas), flyers = mountFlyers(canvas);
    // 雲、芒草、怪獸都是裝飾：畫面捲出去、切到背景或系統設定「減少動態效果」就停
    const loop = now => {
        requestAnimationFrame(loop);
        if (!scene || !visible || document.hidden || still.matches || now - last < FRAME - 2) return;
        last = now;
        const frame = beast.frame(now);
        if (frame || showing) { scene.beast(frame); showing = !!frame; }
        scene.draw(now / 1000); flyers.draw(now, values);
    };
    const redraw = () => { if (scene) { scene.update(values); scene.draw(performance.now() / 1000); } };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
    new ResizeObserver(redraw).observe(canvas);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); scene = null; });
    canvas.addEventListener('webglcontextrestored', () => { scene = createScene(canvas, stage); redraw(); });
    requestAnimationFrame(loop);
    return {
        update(next) { values = next; redraw(); },
        setStage(next) { stage = next; if (scene) { scene.build(stage); redraw(); } },
        // 測試用（天空預覽頁的按鈕）
        spawn(name) { name === 'beast' ? beast.spawn() : flyers.spawn(name); }
    };
}
