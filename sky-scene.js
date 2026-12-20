const VERTEX = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 res, body;
uniform float time, isDay, night, elevation, phase, sunVisible, cover, gloom, rain, snow, fog, storm, wind, seed;
uniform vec3 top, bottom, sunColor, back, middle, front;
uniform sampler2D site;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return v; }
float ridged(vec2 p) { float v = 0., a = .55; for (int i = 0; i < 5; i++) { v += a * (1. - abs(2. * noise(p) - 1.)); p = mat2(1.7, 1.1, -1.1, 1.7) * p + 3.1; a *= .48; } return v; }

float cloudField(vec2 p) {
    vec2 q = vec2(p.x * 1.5 - time * .008, p.y * 2.9);
    q += .3 * vec2(fbm(q * 1.2 + seed), fbm(q * 1.2 + 9. + time * .006));
    return fbm(q * 1.75 + seed * 1.7);
}

vec3 stars(vec2 p) {
    vec3 c = vec3(0.);
    for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 34. : 70.; vec2 g = p * s, id = floor(g), f = fract(g) - .5; float h = hash(id + float(i) * 17.);
        if (h > .86) { vec2 o = (vec2(hash(id + 3.), hash(id + 8.)) - .5) * .6; float d = length(f - o) / (i == 0 ? 1. : 1.25);
            c += mix(vec3(.75, .85, 1.), vec3(1., .9, .75), hash(id + 5.)) * smoothstep(.09, .0, d) * (.45 + .55 * hash(id + 1.)) * (.8 + .2 * sin(time * (1. + h * 2.) + h * 60.)); }
    }
    float band = exp(-pow((p.y - .95 + (p.x - .7) * .45) * 4.2, 2.));
    return c + band * vec3(.16, .17, .26) * pow(fbm(p * 5. + 4.), 1.6) * 1.5;
}

float ridgeLine(float x, float i) {
    float s = seed * .37 + i * 5.7;
    if (i < .5) return .44 + .3 * (ridged(vec2(x * 1.25 + s, s)) - .55) + .03 * fbm(vec2(x * 14., s));
    if (i < 1.5) return .345 + .22 * (ridged(vec2(x * 1.7 + s, s)) - .55) + .022 * fbm(vec2(x * 18., s));
    return .262 + .12 * (fbm(vec2(x * 2.3 + s, s)) - .45) + .012 * fbm(vec2(x * 40., s)) + .009 * pow(noise(vec2(x * 130., s)), 2.);
}

vec3 land(vec3 base, vec2 p, float h, float i, vec3 haze, vec3 light) {
    vec2 q = vec2(p.x * (5. + i * 2.) + (h - p.y) * 3.2, (h - p.y) * (6. + i * 3.) + i * 9.), e = vec2(body.x > p.x ? .07 : -.07, -.06);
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
    float day = 1. - night, d = length(p - body), warm = smoothstep(22., 0., elevation) * day;
    vec3 sky = mix(bottom, top, pow(smoothstep(.2, 1.02, p.y), .85));
    float flashTime = mod(time + 1.2, 9.), flash = storm * exp(-max(flashTime - 1., 0.) * 3.5) * step(1., flashTime);
    vec3 light = mix(mix(vec3(1.28, 1.24, 1.16), vec3(1.45, 1.05, .78), warm), vec3(.62, .74, 1.), night);

    if (isDay > .5) {
        sky += sunColor * (exp(-d * 4.6) * .42 + exp(-d * 1.5) * (.1 + .14 * warm)) * sunVisible;
        float disc = smoothstep(.083, .079, d);
        sky = mix(sky, mix(sunColor * 1.04, sunColor * .6 + vec3(.5, .42, .28), smoothstep(.1, -.02, d) * .75), disc * sunVisible);
    } else {
        sky += stars(p) * smoothstep(.3, .62, p.y) * smoothstep(.35, 1., night) * sunVisible;
        vec2 m = (p - body) / .064; float r = dot(m, m);
        sky += vec3(.5, .56, .72) * (exp(-d * 8.) * .3 + exp(-d * 2.6) * .13) * sunVisible;
        if (r < 1.) {
            vec3 n = vec3(m, sqrt(1. - r)); float a = phase * 6.28318, lit = smoothstep(-.06, .22, dot(n, vec3(sin(a), 0., -cos(a))));
            float maria = smoothstep(.42, .66, fbm(m * 1.7 + 12.)) * .3 + fbm(m * 7.) * .16;
            sky = mix(sky, mix(sky + .03, vec3(1., .965, .87) * (1.08 - maria), lit), smoothstep(1., .9, r) * sunVisible);
        }
    }

    float field = cloudField(p), edge = mix(.66, .2, cover), dens = smoothstep(edge, edge + .2, field + (p.y - .65) * .12);
    vec2 toward = normalize(body - p + .0001) * .055; float lit = clamp((field - cloudField(p + toward)) * 4.2 + .56, 0., 1.);
    vec3 cloudLight = mix(mix(vec3(1.03), bottom, .18) * mix(vec3(1.), vec3(1.06, .86, .72), warm), vec3(.36, .41, .54), night);
    vec3 cloudShade = mix(mix(top, vec3(.62, .66, .72), .45), vec3(.075, .09, .15), night);
    cloudLight = mix(cloudLight, mix(vec3(.74, .77, .79), vec3(.19, .21, .27), night), gloom * .85);
    cloudShade = mix(cloudShade, mix(vec3(.47, .51, .55), vec3(.065, .075, .11), night), gloom * .85);
    vec3 cloud = mix(cloudShade, cloudLight, lit) + sunColor * exp(-d * 4.) * (1. - dens) * sunVisible * .5 * day;
    cloud += vec3(.55, .6, .8) * flash * exp(-length(p - vec2(1.15, .82)) * 2.4) * (.5 + field);
    sky = mix(sky, cloud, dens * smoothstep(.2, .44, p.y) * mix(.9, .97, cover));
    float boltX = 1.13 + (fbm(vec2(p.y * 7., floor((time + 1.2) / 9.) * 3.)) - .5) * .34;
    sky += vec3(.9, .92, 1.) * flash * smoothstep(.006, .0, abs(p.x - boltX)) * smoothstep(.8, .74, p.y) + vec3(.4, .45, .7) * flash * exp(-abs(p.x - boltX) * 22.) * .35 * smoothstep(.85, .7, p.y);

    vec3 haze = mix(bottom, mix(vec3(.8, .83, .84), vec3(.13, .15, .21), night), gloom * .55) + sunColor * exp(-d * 2.2) * .16 * sunVisible * day;
    vec3 col = sky;
    vec3 bases[3] = vec3[3](back, middle, mix(middle, front, .62));
    for (int i = 0; i < 3; i++) { float fi = float(i), h = ridgeLine(p.x, fi); float m = smoothstep(h + .003, h - .003, p.y); if (m > 0.) col = mix(col, land(bases[i], p, h, fi, haze, light), m); }

    float ground = .19 + .018 * fbm(vec2(p.x * 3. + seed, 2.)) + .02 * pow(noise(vec2(p.x * 160. + p.y * 60., 5.)), 3.);
    vec3 soil = front * (.72 + .4 * fbm(p * vec2(60., 130.))) * mix(1., .5, night) ;
    col = mix(col, min(soil, vec3(.42)), smoothstep(ground + .003, ground - .004, p.y));

    vec2 t = vec2((p.x + .4) / 2., p.y); vec4 s = texture(site, t); s.rgb /= max(s.a, .001);
    vec3 steel = mix(mix(front * .55, vec3(.9, .87, .81), pow(s.r, 1.7)) * mix(vec3(1.), light, .6) * mix(1., .78, gloom), haze, .04 + .08 * gloom + .5 * fog);
    steel *= mix(1., .34, night); col = mix(col, steel, s.a);
    float lamps = smoothstep(6., -3., elevation) + gloom * .3; vec3 lamp = vec3(1., .74, .4);
    vec4 glow = textureLod(site, t, 3.5), wide = textureLod(site, t, 5.5);
    col += lamp * (s.g * s.a * 1.0 + glow.g * .8 + wide.g * 1.1) * min(lamps, 1.);
    float blink = .35 + .65 * smoothstep(-.2, .9, sin(time * 2.)); col += vec3(1., .2, .12) * (s.b * s.a + glow.b * 2.6) * min(lamps, 1.) * blink;

    float drift = fbm(vec2(p.x * 2.2 - time * .02, p.y * 7. + time * .01));
    col = mix(col, haze * 1.03, clamp(fog * (.35 + .85 * drift) * smoothstep(.95, .3, p.y) + (rain * .22 + snow * .12) * smoothstep(.75, .2, p.y), 0., .9));


    if (rain > 0.) col += mix(vec3(.85, .9, .95), vec3(.42, .5, .62), night) * (rainLayer(p, 1., 5.2) * .34 + rainLayer(p + 3., 1.7, 6.6) * .22 + rainLayer(p + 7., 2.7, 8.) * .13) * smoothstep(.1, .3, p.y);
    if (snow > 0.) col = mix(col, mix(vec3(1.), vec3(.7, .76, .88), night), min(1., snowLayer(p, 13., .07) * .95 + snowLayer(p + 5., 24., .05) * .75 + snowLayer(p + 9., 42., .035) * .5));
    col = mix(col, front * mix(.42, .2, night), smoothstep(.235, .1, p.y) * .9);
    col += (hash(gl_FragCoord.xy + fract(time)) - .5) * .022;
    outColor = vec4(clamp(col, 0., 1.), 1.);
}`;

function drawSite() {
    const k = 1100, canvas = document.createElement('canvas'); canvas.width = 2 * k; canvas.height = k;
    const c = canvas.getContext('2d'), X = x => (x + .4) * k, Y = y => (1 - y) * k;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tone = (r, g = 0, b = 0) => `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`;
    const box = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(X(x), Y(y + h), w * k, h * k); };
    const line = (x1, y1, x2, y2, w, color) => { c.strokeStyle = color; c.lineWidth = w * k; c.beginPath(); c.moveTo(X(x1), Y(y1)); c.lineTo(X(x2), Y(y2)); c.stroke(); };
    const lamp = (x, y, r = .0035) => { c.fillStyle = tone(.9, 1); c.beginPath(); c.arc(X(x), Y(y), r * k, 0, 7); c.fill(); };
    const beacon = (x, y) => { c.fillStyle = tone(.4, 0, 1); c.beginPath(); c.arc(X(x), Y(y), .0045 * k, 0, 7); c.fill(); };

    const finished = (x, y, w, h, floors, windows) => {
        const g = c.createLinearGradient(X(x), 0, X(x + w), 0); g.addColorStop(0, tone(.62)); g.addColorStop(1, tone(.42)); box(x, y, w, h, g);
        box(x + w, y, .022, h - .006, tone(.2)); box(x - .004, y + h - .007, w + .03, .008, tone(.78));
        for (let f = 0; f < floors; f++) {
            const fy = y + h * (f + .3) / floors; box(x, fy - .009, w, .002, tone(.3));
            for (let i = 0; i < windows; i++) box(x + w * (i + .22) / windows, fy, w * .58 / windows, h * .36 / floors, rnd() > .42 ? tone(.3, .5 + rnd() * .45) : tone(.2));
        }
    };
    const frame = (x, y, w, h, floors, bays) => {
        for (let f = 0; f <= floors; f++) { const fy = y + h * f / floors, short = f === floors ? .6 : 1; box(x, fy - .003, w * short, .006, tone(.5)); if (f < floors) for (let i = 0; i < bays; i++) if (rnd() > .6) box(x + w * i / bays, fy + .003, w / bays, h / floors - .006, tone(.16, rnd() > .6 ? .22 : 0)); }
        for (let i = 0; i <= bays; i++) line(x + w * i / bays, y, x + w * i / bays, y + h * (i / bays > .62 ? (floors - 1) / floors : 1) + .012, .004, tone(.38));
        for (let i = 0; i < bays; i += 2) for (let f = 0; f < floors - 1; f++) line(x + w * i / bays, y + h * f / floors, x + w * (i + 1) / bays, y + h * (f + 1) / floors, .0013, tone(.45));
        for (let i = 0; i <= bays * 3; i++) line(x + w * i / bays / 3, y, x + w * i / bays / 3, y + h * .8, .0008, tone(.66));
        for (let f = 0; f < floors * 2; f++) line(x - .006, y + h * f / floors / 2, x + w + .004, y + h * f / floors / 2, .0009, tone(.66));
        for (let i = 0; i < bays; i += 2) lamp(x + w * (i + .5) / bays, y + h / floors - .009, .003);
    };
    const tower = (x, y, h, s, dir, jib) => {
        const w = .0085 * s, thin = .0013 * s + .0002, shade = tone(.58), dark = tone(.26), step = .019 * s, cab = y + h;
        line(x - w, y, x - w, cab, thin * 1.6, shade); line(x + w, y, x + w, cab, thin * 1.6, dark);
        for (let t = y, i = 0; t < cab - step / 2; t += step, i++) { line(x - w, t, x + w, t, thin, shade); line(x + (i % 2 ? -w : w), t, x + (i % 2 ? w : -w), t + step, thin, shade); }
        const apex = cab + .085 * s, end = x + dir * jib, tail = x - dir * jib * .34, deep = .014 * s;
        box(x - .012 * s, cab - .004 * s, .024 * s, .009 * s, dark); box(dir > 0 ? x + .006 * s : x - .022 * s, cab - .006 * s, .016 * s, .02 * s, tone(.7, .55));
        line(x - w, cab, x, apex, thin * 1.6, shade); line(x + w, cab, x, apex, thin * 1.6, shade);
        line(x, cab, end, cab + .004 * s, thin * 1.5, shade); line(x, cab + deep, end - dir * .03 * s, cab + deep, thin * 1.3, shade);
        const n = Math.round(jib / (.016 * s)); for (let i = 0; i < n; i++) { const a = x + dir * jib * i / n * .97, b = x + dir * jib * (i + 1) / n * .97; line(a, cab, (a + b) / 2, cab + deep, thin, shade); line((a + b) / 2, cab + deep, b, cab, thin, shade); }
        line(x, cab, tail, cab, thin * 2, shade); line(x, cab + deep * .6, tail, cab + deep * .6, thin, shade); box(Math.min(tail, tail + dir * .03 * s), cab - .022 * s, .03 * s, .026 * s, tone(.36));
        line(x, apex, x + dir * jib * .72, cab + deep, thin, shade); line(x, apex, x + dir * jib * .38, cab + deep, thin, shade); line(x, apex, tail, cab, thin, shade);
        const hook = x + dir * jib * .66, drop = cab - .13 * s; box(hook - .006 * s, cab - .006 * s, .012 * s, .006 * s, dark); line(hook, cab, hook, drop, thin * .7, tone(.3));
        line(hook, drop, hook - .016 * s, drop - .014 * s, thin * .7, dark); line(hook, drop, hook + .016 * s, drop - .014 * s, thin * .7, dark); box(hook - .02 * s, drop - .02 * s, .04 * s, .006 * s, tone(.6));
        beacon(x, apex + .003); beacon(end, cab + .006 * s); lamp(x + dir * .012 * s, cab - .01 * s, .0028);
    };

    tower(1.43, .2, .34, .72, -1, .24);
    finished(1.27, .2, .2, .105, 4, 13); box(1.3, .305, .05, .014, tone(.4)); box(1.4, .305, .03, .02, tone(.5));
    for (let i = 0; i < 4; i++) { box(1.365 + i * .011, .305, .005, .034, tone(.6)); }
    frame(1.0, .2, .25, .16, 5, 8);
    tower(.965, .2, .46, 1.05, 1, .42);
    finished(.79, .2, .13, .062, 2, 10); box(.81, .262, .03, .01, tone(.5));
    tower(1.235, .2, .27, .6, 1, .2);
    for (let x = .72; x < 1.6; x += .011) line(x, .188, x, .212, .0012, tone(.5)); line(.72, .211, 1.6, .211, .0014, tone(.6)); line(.72, .2, 1.6, .2, .001, tone(.5));
    for (const x of [.75, .94, 1.12, 1.262, 1.5]) { line(x, .19, x, .262, .0018, tone(.3)); line(x, .262, x + .014, .264, .0016, tone(.3)); lamp(x + .014, .261, .0042); }
    box(.955, .2, .03, .02, tone(.55)); box(.987, .2, .012, .014, tone(.7)); lamp(1.0, .205, .002);

    const blade = (x, h, lean) => { c.strokeStyle = tone(.12 + rnd() * .34); c.lineWidth = (.0012 + rnd() * .0012) * k; c.beginPath(); c.moveTo(X(x), Y(0)); c.quadraticCurveTo(X(x + lean * .2), Y(.12 + h * .7), X(x + lean), Y(.12 + h)); c.stroke(); };
    for (let i = 0; i < 1500; i++) { const x = -.4 + rnd() * 2, near = Math.min(1, Math.abs(x - .75) * 1.1 + .25); blade(x, (.055 + rnd() * .045) * (.75 + near * .35), (rnd() - .3) * .04); }
    for (let i = 0; i < 60; i++) {
        const x = i < 40 ? -.4 + Math.pow(rnd(), 1.6) * 1.05 : 1.36 + rnd() * .24, h = .08 + rnd() * .075, lean = .01 + rnd() * .03; blade(x, h, lean);
        for (let j = 0; j < 16; j++) { const t = j / 16; c.strokeStyle = tone(.62 + rnd() * .3); c.lineWidth = .0011 * k; c.beginPath(); c.moveTo(X(x + lean + t * .004), Y(.12 + h - t * .03)); c.lineTo(X(x + lean + .006 + t * .008), Y(.12 + h + .012 - t * .034)); c.stroke(); }
    }
    return canvas;
}

export function createScene(canvas) {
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
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawSite()); gl.generateMipmap(gl.TEXTURE_2D);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

    const locations = {}, set = (name, value) => {
        const at = locations[name] ??= gl.getUniformLocation(program, name);
        Array.isArray(value) ? gl[`uniform${value.length}f`](at, ...value) : gl.uniform1f(at, value);
    };
    return {
        update(values) { for (const name in values) set(name, values[name]); },
        draw(seconds) {
            const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            gl.viewport(0, 0, w, h); set('res', [w, h]); set('time', seconds); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
    };
}

const FRAME = 1000 / 30;

export function mountSky(canvas, values) {
    let scene = createScene(canvas), visible = true, last = 0;
    if (!scene) return null;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const loop = now => {
        requestAnimationFrame(loop);
        if (!scene || !visible || still.matches || now - last < FRAME - 2) return;
        last = now; scene.draw(now / 1000);
    };
    const redraw = () => { if (scene) { scene.update(values); scene.draw(performance.now() / 1000); } };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
    new ResizeObserver(redraw).observe(canvas);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); scene = null; });
    canvas.addEventListener('webglcontextrestored', () => { scene = createScene(canvas); redraw(); });
    requestAnimationFrame(loop);
    return next => { values = next; redraw(); };
}
