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
uniform sampler2D site, lights, grass, beast, film;
uniform vec2 filmOn; // 鯤化鵬影片：濃度、要不要左右翻
uniform vec4 beastRect; // 鯤鵬那張圖在畫面上的位置（x, y, 寬, 高）
uniform vec3 ocean; // 海浪：海面高度、整體濃度、變成風的程度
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
    // ── 鯤鵬出場：整幅畫淡成宣紙，濃淡墨畫的浪一層層翻上來，最後拉長成一筆筆的風散掉 ──
    if (ocean.y > 0.) {
        float w = ocean.z, rise = ocean.x - 1.1, cover = 0., wash = 0., stroke = 0., foam = 0., above = 9.;
        vec3 paperC = vec3(.945, .925, .875) * (.965 + .06 * fbm(p * vec2(90., 70.)));
        vec3 inkC = vec3(.13, .15, .19);
        col = mix(col, paperC, ocean.y * .93 * smoothstep(-.6, -.25, rise) * (1. - w * .7));
        vec2 q = vec2(p.x * mix(1., .28, w) - time * (.012 + w * .28), p.y);
        float spray = 0.;
        for (int i = 0; i < 6; i++) {
            // 後面的浪小、淡、密；前面的浪大、濃。浪頭往前斜，像要捲過來
            float fi = float(i), sc = .55 + fi * .11, fx = q.x * (3.3 - fi * .32) + fi * 1.9 + time * (.04 + fi * .012);
            float sk = fx + .45 * sin(fx), peak = pow(.5 + .5 * sin(sk), 4.), big = .7 + .6 * fbm(vec2(fx * .25, fi * 3.1));
            float crest = 1.03 - fi * .175 + rise + (.08 + fi * .028) * big * (peak - .3) + .01 * sin(fx * 3.3 + time * .8 + fi);
            float depth = crest - p.y, tone = mix(.5, 1., fi / 5.);
            float foamH = .075 * sc * peak * peak * big * (.7 + .5 * fbm(vec2(fx * 1.6, time * .12 + fi)));
            if (depth > 0.) {
                cover = 1.;
                // 浪身：浪頭下留白，往下淡墨越來越濃，有水分不均的濃淡
                wash = tone * smoothstep(.0, .15 * sc, depth) * (.28 + .32 * fbm(vec2(q.x * 3.5 + fi * 5., p.y * 6.)));
                // 浪頭一筆濃墨，粗細變化、乾筆斷續
                float wid = (.002 + .004 * fbm(vec2(fx * 1.3, fi)) + .004 * peak) * sc;
                stroke = smoothstep(wid, wid * .3, abs(depth - wid * .6)) * (.5 + .5 * step(.3, fbm(vec2(q.x * 40. + fi * 9., p.y * 5.))));
                // 順著浪形的一道道細線，越往下間距越大、越淡
                float v = sqrt(depth / sc) * 13., dl = .5 - abs(fract(v) - .5);
                stroke = max(stroke, tone * .6 * smoothstep(.1, .03, dl) * smoothstep(.75, .2, depth / sc) * step(.8, v) * (.5 + .5 * step(.35, fbm(vec2(fx * 6., v)))));
            } else if (-depth < foamH + .004 && foamH > .003) {
                // 浪花：浪頭往前翻出來的一團留白，外圈一道淡墨邊
                float e = foamH + depth;
                cover = 1.; wash = 0.;
                stroke = tone * .75 * smoothstep(.0035, .0008, abs(e - .0015)) * step(.25, fbm(vec2(fx * 30., p.y * 30.)));
            } else if (-depth < foamH * 2.6 + .01 && peak > .5) {
                spray = max(spray, peak);
            }
        }
        above = spray > 0. ? 0. : 9.;
        foam = 0.;
        vec2 sg = vec2(q.x * 95., p.y * 95.); float dots = step(.93, hash(floor(sg) + 7.)) * smoothstep(.32, .12, length(fract(sg) - .5)) * step(above, .5) * spray;
        // 變成風：淡墨洗掉，只剩被拉長的墨線一筆筆往前飄
        wash *= 1. - w; foam *= 1. - w; dots *= 1. - w; stroke *= (1. - w * .3) * mix(1., step(.45, fbm(vec2(q.x * 3., p.y * 60.))), w);
        vec3 seaCol = mix(paperC, inkC * 1.6 + vec3(.0, .03, .06), clamp(wash, 0., .85));
        seaCol = mix(seaCol, inkC, clamp(stroke + foam * .9, 0., 1.));
        float show = ocean.y * max(cover * (1. - w), max(stroke, foam));
        col = mix(col, seaCol * mix(1., .55, night), clamp(show, 0., 1.));
        col = mix(col, inkC, dots * ocean.y * .8);
    }
    // 鯤化鵬的水墨影片：等比例放大蓋滿畫面（多出來的裁掉），畫面中心對齊
    if (filmOn.x > 0.) {
        float aspect = res.x / res.y, h = max(1., aspect / 1.75);
        vec2 v = vec2((p.x - 1.576 + aspect * .5) / (1.75 * h) + .5, (p.y - .5) / h + .5);
        if (filmOn.y > .5) v.x = 1. - v.x;
        col = mix(col, texture(film, v).rgb * mix(1., .55, night), filmOn.x);
    }
    if (beastOn > .5) {
        vec2 bt = (p - beastRect.xy) / beastRect.zw;
        if (bt.x > 0. && bt.x < 1. && bt.y > 0. && bt.y < 1.) {
            vec4 b = texture(beast, bt); vec3 c = b.rgb / max(b.a, .001);
            col = mix(col, c * mix(vec3(1.), light * .85, .35) * mix(1., .35, night), b.a);
        }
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
    // 影片用第 4 張貼圖，每格整張換掉，不做 mipmap
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(program, 'film'), 4);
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
        // 鯤鵬：有就把這一格的圖傳上去，沒有就關掉
        beast(frame) {
            if (!frame) { set('beastOn', 0); set('ocean', [0, 0, 0]); set('filmOn', [0, 0]); return; }
            gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.canvas); gl.generateMipmap(gl.TEXTURE_2D);
            set('beastOn', 1); set('beastRect', frame.rect); set('ocean', frame.sea);
            const film = frame.film;
            if (film && film.alpha > 0 && film.video.readyState >= 2) { gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film.video); }
            set('filmOn', film && film.video.readyState >= 2 ? [film.alpha, film.mirror] : [0, 0]);
        },
        draw(seconds) {
            const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            gl.viewport(0, 0, w, h); set('res', [w, h]); set('time', seconds); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

const FRAME = 1000 / 30;

// ── 鯤化為鵬（《莊子．逍遙遊》）：偶爾中式海浪湧上來蓋滿畫面，鯤游到中間轉身化成大鵬飛走，海浪變成風散掉 ──
// 鯤鵬畫在一張小畫布上（真實顏色），海浪在 shader 裡畫；只有出場時才每格更新
const BEAST = { k: 300, w: 1.5, h: 1.05 };
const ease = x => x * x * (3 - 2 * x), clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, t) => a + (b - a) * t;
const rgba = (r, g, b, a = 1) => `rgba(${r},${g},${b},${a})`;

// 水墨筆觸的小工具：一筆是一串點，筆寬照 width(k) 變化（k 從 0 到 1），用 shadowBlur 做出墨暈開的濕邊
function brush(c, pts, width, tone, alpha, soft = 0) {
    const n = pts.length - 1, left = [], right = [];
    for (let i = 0; i <= n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len, w = width(i / n) / 2;
        left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
    }
    c.save(); c.fillStyle = c.shadowColor = `rgba(${tone},${tone},${tone + 6},${alpha.toFixed(3)})`; c.shadowBlur = soft;
    c.beginPath(); left.forEach(p => c.lineTo(...p)); right.reverse().forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); c.restore();
}
const curve = (a, ctrl, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, u = 1 - k; return [u * u * a[0] + 2 * u * k * ctrl[0] + k * k * b[0], u * u * a[1] + 2 * u * k * ctrl[1] + k * k * b[1]]; });
const taper = (w, head = .2, tail = .9) => k => w * Math.min(1, k / head) * Math.min(1, (1 - k) / (1 - tail) + .15);

// 鯤：水墨畫的大魚，背上是濃墨、往肚子淡成宣紙白，墨線勾出頭、喉褶和鰭；L 是身長（像素），面向右。fade 是化成墨霧的程度，grow 是胸鰭長成翅膀的程度
function drawKun(c, L, t, fade, grow) {
    const N = 48, spine = [], top = [], bottom = [];
    for (let i = 0; i <= N; i++) { const s = i / N; spine.push([(.5 - s) * L, Math.sin(s * 4.4 - t * 1.4) * (.004 + .05 * s ** 1.8) * L]); }
    const sm = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
    const up = s => (.095 * Math.sqrt(Math.min(1, .05 + s / .22)) * (1 - .86 * sm(.15, 1.02, s)) + .01) * L, down = s => up(s) * (1.3 - .4 * s);
    for (let i = 0; i <= N; i++) {
        const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len, s = i / N;
        top.push([spine[i][0] - nx * up(s), spine[i][1] - ny * up(s)]); bottom.push([spine[i][0] + nx * down(s), spine[i][1] + ny * down(s)]);
    }
    const at = (list, s) => list[Math.round(clamp01(s) * N)], body = 1 - fade;
    const outline = () => { c.beginPath(); top.forEach(p => c.lineTo(...p)); for (let i = N; i >= 0; i--) c.lineTo(...bottom[i]); c.closePath(); };
    const soft = .03 * L;
    // 胸鰭：一筆長長的淡墨，前緣一道濃墨；長成翅膀時變長、尾端散成幾根羽毛
    const fin = (near, swing) => {
        const root = at(bottom, .26), len = (.36 + grow * .5) * L, a = 2.6 + swing - grow * .9, tip = [root[0] + Math.cos(a) * len, root[1] + Math.sin(a) * len], mid = [root[0] + Math.cos(a - .25) * len * .55, root[1] + Math.sin(a - .25) * len * .55];
        const k = near ? 1 : .55;
        brush(c, curve(root, mid, tip), taper(.075 * L * (1 + grow * .6), .15, .7), 70, .5 * k * Math.max(body, grow), soft * .5);
        brush(c, curve([root[0], root[1] - .02 * L], [mid[0], mid[1] - .03 * L], tip), taper(.016 * L, .1, .8), 25, .85 * k * Math.max(body, grow), 2);
        for (let i = 0; i < 6; i++) { const f = i / 5, base = [lerp(mid[0], tip[0], f), lerp(mid[1], tip[1], f)], end = [base[0] + Math.cos(a + 1.2) * .07 * L * (1 + grow), base[1] + Math.sin(a + 1.2) * .07 * L * (1 + grow)];
            if (grow > .05) drybrush(c, curve(base, [lerp(base[0], end[0], .5) - .01 * L, lerp(base[1], end[1], .5)], end, 6), taper(.02 * L * grow, .1, .6), 40 + i * 8, .6 * k * grow, 4, i + (near ? 20 : 0)); }
    };
    fin(false, .25 + Math.sin(t * 1.1 + 1.2) * .15);
    if (body > .01) {
        // 尾鰭：兩筆往外甩的濃墨
        const tail = at(spine, 1), tb = at(spine, .94), ta = Math.atan2(tail[1] - tb[1], tail[0] - tb[0]);
        for (const s of [-1, 1]) { const end = [tail[0] + Math.cos(ta + s * 1.05) * .16 * L, tail[1] + Math.sin(ta + s * 1.05) * .16 * L]; brush(c, curve(tail, [tail[0] + Math.cos(ta + s * .4) * .1 * L, tail[1] + Math.sin(ta + s * .4) * .1 * L], end), taper(.05 * L, .2, .75), 30, .8 * body, 3); }
        // 身體：先一層淡墨，再在背上加濃墨，往肚子留白
        outline(); c.save(); c.globalAlpha = body; c.fillStyle = c.shadowColor = 'rgba(150,154,160,.55)'; c.shadowBlur = soft; c.fill(); c.restore();
        c.save(); outline(); c.clip(); c.globalAlpha = body;
        const g = c.createLinearGradient(0, -.1 * L, 0, .1 * L); g.addColorStop(0, 'rgba(28,32,40,.92)'); g.addColorStop(.42, 'rgba(70,78,90,.6)'); g.addColorStop(.62, 'rgba(240,236,226,.6)'); g.addColorStop(1, 'rgba(246,242,232,.9)');
        c.fillStyle = g; c.fillRect(-.7 * L, -.3 * L, 1.4 * L, .6 * L);
        // 墨的濃淡變化（像水分不均）
        let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 18; i++) { const s = rnd() * .95, p = at(top, s), r = (.03 + rnd() * .06) * L, gg = c.createRadialGradient(p[0], p[1] + r * .5, 0, p[0], p[1] + r * .5, r); gg.addColorStop(0, `rgba(20,24,30,${(.15 + rnd() * .2).toFixed(3)})`); gg.addColorStop(1, 'rgba(20,24,30,0)'); c.fillStyle = gg; c.fillRect(p[0] - r, p[1] - r * .5, r * 2, r * 2); }
        // 喉褶：細細的淡墨線
        for (let k = 1; k <= 6; k++) brush(c, Array.from({ length: 13 }, (_, i) => { const s = .03 + i * .035, p = at(spine, s); return [p[0], p[1] + down(s) * (1 - k * .13)]; }), taper(.0035 * L, .1, .7), 60, .5, 0);
        c.restore();
        // 墨線：背脊一筆，頭和下巴一筆，眼睛、嘴角
        brush(c, top.slice(1, N - 2), k => (.004 + .012 * Math.sin(Math.PI * k) ** .6) * L, 18, .9 * body, 1.5);
        brush(c, bottom.slice(1, Math.round(N * .55)), k => (.003 + .005 * Math.sin(Math.PI * k)) * L, 40, .6 * body, 1);
        const m0 = at(spine, .01), m1 = at(spine, .2), eye = at(spine, .22);
        brush(c, curve([m0[0], m0[1] + .015 * L], [lerp(m0[0], m1[0], .5), m0[1] + .045 * L], [m1[0], m1[1] + .03 * L]), taper(.007 * L, .1, .8), 20, .85 * body, 1);
        c.save(); c.globalAlpha = body; c.fillStyle = 'rgba(14,14,16,.95)'; c.beginPath(); c.ellipse(eye[0], eye[1] + .006 * L, .008 * L, .006 * L, 0, 0, 7); c.fill(); c.restore();
        // 頭頂幾點小疙瘩
        for (let i = 0; i < 5; i++) { const p = at(top, .03 + i * .03); c.save(); c.globalAlpha = body * .7; c.fillStyle = 'rgba(20,22,26,.8)'; c.beginPath(); c.arc(p[0], p[1] + .006 * L, .004 * L, 0, 7); c.fill(); c.restore(); }
    }
    // 化成墨霧：從身體散出去的淡墨點
    if (fade > 0 && fade < 1) {
        let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = Math.sin(Math.PI * fade);
        for (let i = 0; i < 36; i++) { const s = rnd(), p = at(spine, s), r = (.03 + rnd() * .05) * L, out = (rnd() - .5) * .5 * L * fade, x = p[0] + (rnd() - .5) * .1 * L + out * .4, y = p[1] + out;
            const g = c.createRadialGradient(x, y, 0, x, y, r * (1 + fade * 2)); g.addColorStop(0, `rgba(30,34,42,${(.2 * spread).toFixed(3)})`); g.addColorStop(1, 'rgba(30,34,42,0)'); c.fillStyle = g; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
    }
    fin(true, Math.sin(t * 1.1) * .2);
}

// 乾筆：一筆拆成好幾根細毛，每根在不同地方斷掉，留下飛白
function drybrush(c, pts, width, tone, alpha, hairs = 7, seed = 1) {
    let sd = seed * 7919 + 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, n = pts.length - 1;
    for (let h = 0; h < hairs; h++) {
        const off = hairs > 1 ? h / (hairs - 1) - .5 : 0, from = Math.floor(rnd() * .2 * n), to = n - Math.floor(rnd() * .45 * n * (Math.abs(off) * 1.6 + .2)), hair = [];
        for (let i = from; i <= to; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width(i / n) * off;
            hair.push([pts[i][0] - (b[1] - a[1]) / len * w, pts[i][1] + (b[0] - a[0]) / len * w]); }
        if (hair.length > 2) brush(c, hair, k => width(lerp(from / n, to / n, k)) / hairs * 1.7 * Math.min(1, (1 - k) * 4 + .2), tone + rnd() * 30, alpha * (.55 + rnd() * .45), .5);
    }
}

// 大鵬：從背後看、往遠處飛的巨鳥。翅膀是一大片暈開的淡墨，飛羽用乾筆一根根撇出去，尾巴拖著幾條長長的尾羽；沒有勾邊、沒有白臉。
// open 是翅膀張開的程度（化身時從 0 長到 1），f 是拍翅（-1 往下、1 往上）
function drawPeng(c, B, f, open, t = 0) {
    const wing = side => {
        const lift = -.12 - f * .5, sh = [side * .07 * B, -.06 * B], span = 1.45 * B * (.35 + .65 * open), dir = [side * Math.cos(lift), Math.sin(lift)];
        const wrist = [sh[0] + dir[0] * span * .46, sh[1] + dir[1] * span * .46 - .05 * B], tipA = Math.atan2(dir[1], dir[0]);
        // 整片翅膀先一層濕的淡墨，邊緣暈開
        brush(c, curve(sh, [lerp(sh[0], wrist[0], .5), sh[1] - .05 * B], [wrist[0] + dir[0] * span * .45, wrist[1] + dir[1] * span * .45], 14), k => .42 * B * Math.sin(Math.PI * Math.min(1, k * .95 + .08)) * (1 - k * .35), 120, .28, .09 * B);
        // 次級飛羽：從手臂往後垂，濃淡交錯
        for (let i = 0; i < 12; i++) { const k = i / 11, base = [lerp(sh[0], wrist[0], k), lerp(sh[1], wrist[1], k)], a = Math.PI / 2 + side * (-.15 - k * .5) - f * .2, len = (.36 - k * .06) * B * (.5 + .5 * open);
            const end = [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len];
            drybrush(c, curve(base, [base[0] + Math.cos(a + side * .12) * len * .55, base[1] + Math.sin(a + side * .12) * len * .55], end, 10), taper(.07 * B, .15, .7), 30 + (i % 3) * 25, .7, 5, i * 3 + side + 9); }
        // 初級飛羽：翼尖一根根張開，最濃
        for (let i = 0; i < 7; i++) { const k = i / 6, a = tipA + side * (k * .8 - .12) + f * side * .1 * k, len = (.62 - k * .14) * span;
            const end = [wrist[0] + Math.cos(a) * len, wrist[1] + Math.sin(a) * len];
            drybrush(c, curve(wrist, [wrist[0] + Math.cos(a - side * .12) * len * .5, wrist[1] + Math.sin(a - side * .12) * len * .5], end, 14), taper(.06 * B, .1, .6), 14 + (i % 2) * 18, .9, 6, i * 5 + side + 3); }
        // 翅膀前緣：一筆飽墨，肩膀粗、往翼尖變細
        brush(c, curve(sh, [lerp(sh[0], wrist[0], .5), lerp(sh[1], wrist[1], .5) - .06 * B], wrist, 14), k => (.07 - .045 * k) * B, 22, .82, .012 * B);
        // 覆羽：前緣下面幾撇短的中墨
        for (let i = 0; i < 7; i++) { const k = (i + .5) / 7, p = [lerp(sh[0], wrist[0], k), lerp(sh[1], wrist[1], k) + .02 * B]; brush(c, curve(p, [p[0] + side * .03 * B, p[1] + .05 * B], [p[0] + side * .02 * B, p[1] + .11 * B], 6), taper(.04 * B, .2, .6), 60, .55, .006 * B); }
    };
    // 長尾羽：幾條拖在後面的長墨線，跟著風擺
    for (let i = 0; i < 5; i++) { const o = (i - 2) * .06 * B, sway = Math.sin(t * 2 + i) * .06 * B, base = [o * .3, .14 * B], end = [o * 2.2 + sway * 2, (.75 + (i % 2) * .15 - Math.abs(i - 2) * .08) * B];
        drybrush(c, curve(base, [o + sway, .45 * B], end, 18), taper(.05 * B, .08, .5), 30 + (i % 2) * 30, .75, 4, 40 + i); }
    wing(-1); wing(1);
    // 身體：一筆飽滿的濃墨，頭小小的往前
    brush(c, curve([0, -.26 * B], [0, -.05 * B], [0, .2 * B], 12), k => .2 * B * Math.sin(Math.PI * Math.min(1, .15 + k * .95)) ** .8, 26, .88, .02 * B);
    brush(c, curve([0, -.36 * B], [0, -.33 * B], [0, -.24 * B], 6), k => .1 * B * Math.sin(Math.PI * Math.min(1, .12 + k)), 18, .95, .01 * B);
    c.fillStyle = 'rgba(176,120,52,.9)'; c.beginPath(); c.moveTo(-.016 * B, -.355 * B); c.lineTo(.016 * B, -.355 * B); c.lineTo(0, -.41 * B); c.fill();
    // 背上一抹淡一點的墨，像光照在羽毛上
    brush(c, curve([0, -.2 * B], [0, -.08 * B], [0, .06 * B], 8), k => .07 * B * Math.sin(Math.PI * k), 90, .35, .02 * B);
}

// 一次出場約 25 秒，時間表寫在 frameAt 裡
function plan(aspect, dir) { return { aspect, dir, left: 1.576 - aspect, total: 25 }; }

export function createBeast() {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    canvas.width = Math.round(BEAST.w * BEAST.k); canvas.height = Math.round(BEAST.h * BEAST.k);
    const frameAt = (trip, t) => {
        const { aspect, dir, left } = trip, X = (f, d = dir) => d > 0 ? left + aspect * f : left + aspect * (1 - f);
        // 時間表：0–2.5 秒海浪湧上來蓋滿畫面；1.5–10 秒鯤游到中間；10–12 秒轉身；12–15.5 秒化成鵬；15.5–25 秒鵬飛出畫面；13–19 秒海浪變成風、16–24 秒散掉
        const swim = ease(clamp01((t - 1.5) / 8.5)), turn = clamp01((t - 10) / 2), morph = ease(clamp01((t - 12) / 3.5)), fly = clamp01((t - 15.5) / 9.5);
        const flipX = Math.cos(Math.PI * ease(turn)), back = -dir;
        let x = X(lerp(-.35, .5, swim)), y = .46 + Math.sin(t * .9) * .02, tilt = Math.sin(t * .9 + 1) * .04, scale = 1;
        if (fly > 0) { const e = fly ** 1.4; x = X(lerp(.5, 1.35, fly), back); y = lerp(.48, 1.3, e); tilt = .12 * Math.min(1, fly * 3); scale = lerp(1, .55, fly); }
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
        c.setTransform(dir * flipX * scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
        // 轉身時身體往畫面裡彎，看起來是在水裡掉頭
        if (turn > 0 && turn < 1) c.transform(1, 0, Math.sin(Math.PI * turn) * .25, 1, 0, 0);
        c.rotate(tilt);
        // 先用力拍幾下往上爬，中間張開翅膀滑翔一段，再拍著飛走
        const glide = ease(clamp01((fly - .35) / .1)) * ease(clamp01((.65 - fly) / .1)), flap = lerp(Math.sin((t - 15.5) * 2.6), -.2, glide);
        // 連續變形：胸鰭先慢慢長成翅膀，身體散成墨霧，鵬再從墨裡張開翅膀
        const grow = ease(clamp01((t - 11.3) / 3.2)), fade = ease(clamp01((t - 12.2) / 2.6)), born = ease(clamp01((t - 12.8) / 2.2)), open = ease(clamp01((t - 13) / 2.6));
        if (fade < 1) drawKun(c, .9 * BEAST.k, t, fade, grow);
        if (born > 0) { c.save(); c.globalAlpha = born; const g = .6 + .4 * open; c.scale(g, g); drawPeng(c, .3 * BEAST.k, open < 1 ? lerp(-.7, .3, open) : flap, Math.max(.1, open), t); c.restore(); }
        c.globalAlpha = 1;
        const sea = [lerp(-.08, 1.25, ease(clamp01(t / 2.5))), 1 - ease(clamp01((t - 16) / 8)), ease(clamp01((t - 13) / 6))];
        return { canvas, pose: { kind: t < 10 ? 'kun' : t < 12 ? 'turn' : t < 15.5 ? 'morph' : 'peng' }, rect: [x - BEAST.w / 2, y - BEAST.h / 2, BEAST.w, BEAST.h], sea };
    };
    // 有影片時的版本：水墨海浪先湧上來蓋滿畫面，接著播影片（鯤在浪裡游、躍出水面長出翅膀），
    // 影片裡牠剛飛起來時一團墨霧炸開，影片淡掉，完整的大鵬從墨霧裡張開翅膀往遠處飛走，海浪變成風散掉。
    // m 是墨霧炸開後過了幾秒（還沒炸開是負的）
    const filmAt = (trip, t, m, video) => {
        const { aspect, dir, left } = trip, h = Math.max(1, aspect / 1.75);
        // 影片裡牠在畫面的位置（影片座標，左下 0、右上 1），換成天空圖的座標
        const fx = dir > 0 ? FILM.at[0] : 1 - FILM.at[0], x0 = left + aspect / 2 + (fx - .5) * 1.75 * h, y0 = .5 + (FILM.at[1] - .5) * h;
        const fly = clamp01((m - 1.6) / 7), e = fly ** 1.3;
        const x = lerp(x0, dir > 0 ? left + aspect * 1.3 : left - aspect * .3, fly), y = lerp(y0, 1.4, e), scale = lerp(1.4, .45, fly);
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
        if (m > 0) {
            c.setTransform(dir * scale, 0, 0, scale, canvas.width / 2, canvas.height / 2); c.rotate(.15 * Math.min(1, fly * 3) - .1);
            const born = ease(clamp01((m - .6) / .9)), open = ease(clamp01((m - .7) / 1.1)), glide = ease(clamp01((fly - .35) / .1)) * ease(clamp01((.65 - fly) / .1));
            const flap = open < 1 ? lerp(-.7, .3, open) : lerp(Math.sin((m - 1.8) * 2.6 + 1.6), -.2, glide);
            if (born > 0) { c.save(); c.globalAlpha = born; drawPeng(c, .3 * BEAST.k, flap, Math.max(.1, open), t); c.restore(); }
            // 墨霧：一大團淡墨從牠身上炸開再散掉，蓋住影片換成畫的大鵬那一下
            const puff = Math.sin(Math.PI * clamp01(m / 2.6)), grow = Math.sqrt(clamp01(m / 1.4));
            if (puff > .01) {
                c.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height / 2);
                let sd = 21; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, R = .62 * BEAST.k;
                for (let i = 0; i < 64; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * (.3 + grow * .8), px = Math.cos(a) * d * 1.35, py = Math.sin(a) * d * .75, r = (.07 + rnd() * .1) * BEAST.k * (.5 + grow * .7), k = puff * (.6 + rnd() * .4);
                    const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(38,42,50,${(.4 * k).toFixed(3)})`); g.addColorStop(.5, `rgba(70,74,82,${(.16 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(70,74,82,0)'); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2); }
            }
        }
        const alpha = m < 0 ? ease(clamp01((t - FILM.start) / .7)) : 1 - ease(clamp01((m - .5) / 1.1));
        const sea = [lerp(-.08, 1.25, ease(clamp01(t / 2.5))), m < 0 ? 1 : 1 - ease(clamp01((m - 3.5) / 7)), m < 0 ? 0 : ease(clamp01((m - 1.6) / 5))];
        return { canvas, pose: { kind: m < 0 ? 'film' : m < 1 ? 'morph' : 'peng' }, rect: [x - BEAST.w / 2, y - BEAST.h / 2, BEAST.w, BEAST.h], sea, film: { video, alpha, mirror: dir > 0 ? 0 : 1 } };
    };
    return { frameAt, filmAt, plan: (aspect, dir = Math.random() < .5 ? 1 : -1) => plan(aspect, dir) };
}

// 影片：kun-peng.mp4（5 秒），海浪蓋滿後第 2 秒開始播，放慢成 0.8 倍；播到 3.7 秒（牠剛長出翅膀、還是半鳥半魚）時影片停在那一格，墨霧炸開。
// at 是那時候牠身體在影片畫面的位置。影片載不到或播不動時，就改用畫的鯤鵬
const FILM = { src: 'kun-peng.mp4', start: 2, rate: .8, morph: 3.7, at: [.55, .55], after: 11 };
function loadFilm() {
    const video = document.createElement('video');
    video.muted = true; video.defaultMuted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    video.preload = 'auto'; video.src = new URL(FILM.src, import.meta.url).href; video.load();
    return video;
}

function mountBeast(canvas) {
    const beast = createBeast();
    let trip = null, born = 0, nextAt = performance.now() + 20000 + Math.random() * 20000, video = null;
    // 影片開頁 8 秒後才開始下載（約 0.8 MB），不跟行事曆搶
    setTimeout(() => { video = loadFilm(); }, 8000);
    const end = now => { trip = null; nextAt = now + 180000 + Math.random() * 180000; if (video) video.pause(); return null; };
    return {
        spawn(now = performance.now()) {
            trip = beast.plan(canvas.clientWidth / canvas.clientHeight); born = now;
            if (!video) video = loadFilm();
            trip.film = video.readyState >= 1 && !video.error; trip.played = false; trip.morphAt = null;
        },
        frame(now) {
            if (!trip && now >= nextAt) this.spawn(now);
            if (!trip) return null;
            const t = (now - born) / 1000;
            if (trip.film) {
                if (t >= FILM.start && !trip.played) {
                    trip.played = true; video.currentTime = 0; video.playbackRate = FILM.rate;
                    video.play().catch(() => { if (trip && trip.morphAt === null) trip.film = false; });
                }
                // 影片卡住播不動，就改用畫的鯤鵬接下去
                if (trip.played && trip.morphAt === null && t > FILM.start + 2.5 && video.currentTime < .2) { trip.film = false; video.pause(); }
                if (trip.played && trip.morphAt === null && (video.currentTime >= FILM.morph || video.ended)) { trip.morphAt = t; video.pause(); }
                if (trip.film) {
                    const m = trip.morphAt === null ? -1 : t - trip.morphAt;
                    if (m > FILM.after || t > 40) return end(now);
                    return beast.filmAt(trip, t, m, video);
                }
            }
            if (t > trip.total) return end(now);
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
    // 雲、芒草、鯤鵬、鳥都是裝飾：畫面捲出去、切到背景或系統設定「減少動態效果」就停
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
