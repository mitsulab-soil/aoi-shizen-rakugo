// 寄席 胡蝶亭 ── 高座の上の動く物（碧・めくり・扇子・手ぬぐい）に、部屋の画と同じ灯りを当てる
// 部屋の光は Blender で測ってある（nodes.json の aoi：まわりから回りこむ光＝球面調和 9 つ＋場所による傾き、近い灯＝位置と強さ）。
// 碧の形・色・柄・服の作りは変えない。変えるのは陰影だけ：肌に光がしみて回りこむ・髪の一本ごとのつや・着物の折りじわと布目・目の映りこみ
export function createHikari({ THREE, J, dir, ver = '', K = {} }) {
  const A = J.aoi; if (!A) return null;
  const V3 = THREE.Vector3, V4 = THREE.Vector4, GAIN = J.gain || [1, 1, 1], NL = A.lights, n9 = Array.from({ length: 36 }, () => new V3()), nl = NL.length;
  const S = { uCamW: { value: new THREE.Matrix4() }, uSH: { value: n9 }, uLP: { value: NL.map(l => new V3(...l.p)) }, uLC: { value: NL.map(() => new V3()) }, uHead: { value: new V3(0, 1.36, .05) }, uFwd: { value: new V3(0, 0, 1) }, uWorn: { value: 1 }, uWeave: { value: null }, uFold: { value: null }, uHdI: { value: new THREE.Matrix4() } };
  const LIT = `
    uniform mat4 uCamW; uniform vec3 uSH[36]; uniform vec3 uLP[${nl}]; uniform vec3 uLC[${nl}]; vec3 rQ[9];
    void roomAt(vec3 q){ for (int i = 0; i < 9; i++) rQ[i] = uSH[i] + uSH[9 + i] * q.x + uSH[18 + i] * q.y + uSH[27 + i] * q.z; }
    vec3 roomN(vec3 n){ return max(rQ[0] + rQ[1] * n.y + rQ[2] * n.z + rQ[3] * n.x + rQ[4] * n.x * n.y + rQ[5] * n.y * n.z + rQ[6] * (3.0 * n.z * n.z - 1.0) + rQ[7] * n.x * n.z + rQ[8] * (n.x * n.x - n.y * n.y), vec3(0.0)); }
    vec3 roomE(vec3 n, vec3 q){ roomAt(q); return roomN(n); }
    vec3 aoTint(float ao, vec3 a){ return max(vec3(ao), ((ao * (2.0404 * a - 0.3324) + (0.6417 - 4.7951 * a)) * ao + 2.7552 * a + 0.6903) * ao); }   // 陰の中は、まわりの色がうつって少し明るい
    // part：w 布の毛羽。gl：x 艶の強さ、y 艶の細さ
    vec3 roomLit(vec3 alb, vec3 N, vec3 P, vec3 V, float occ, float key, vec4 part, vec2 gl){
      roomAt(clamp(P - vec3(0.0, 1.0, 0.02), -0.45, 0.45)); float ao = 1.0 - occ; vec3 a = min(alb, vec3(0.9)), E = roomN(N) * aoTint(ao, a), S = vec3(0.0); float dv = 1.0 - 0.6 * occ;
      for (int i = 0; i < ${nl}; i++) { vec3 d = uLP[i] - P; float r2 = dot(d, d); vec3 L = d * inversesqrt(r2), I = uLC[i] / max(r2, 0.06) * (i == 0 ? key : dv); float nl = dot(N, L); E += I * max(0.0, (nl + 0.10) / 1.10) / 1.06; S += I * pow(max(0.0, dot(N, normalize(L + V))), gl.y) * gl.x * step(0.0, nl); }
      float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.5); return alb * E * (1.0 + part.w * fr) + S; }`;
  const NOI = `
    float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f) * 2.0 - 1.0; }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y) * 2.0 - 1.0; }`;
  // 肌：赤い光ほど深くしみて遠くまで回る（向きを色ごとに変える）。つやは、うるおいの広い光と皮脂の細い光の二つ。薄い所は後ろの光が赤く透ける
  const SKIN = NOI + `
    vec3 skinLit(vec3 alb, vec3 Ns, vec3 Nd, vec3 P, vec3 V, float occ, float key, float oil, float thin){
      roomAt(clamp(P - vec3(0.0, 1.0, 0.02), -0.45, 0.45)); float ao = 1.0 - occ, nv = clamp(dot(Nd, V), 0.0, 1.0); vec3 aoC = pow(vec3(max(ao, 0.0) + 1e-4), vec3(0.84, 1.0, 1.06)), nm = normalize(mix(Ns, Nd, 0.6)), T = vec3(1.0, 0.28, 0.13);
      vec3 E = vec3(roomN(Ns).r, roomN(nm).gb) * aoC + roomN(-Nd) * T * thin, S = vec3(0.0); vec3 w = vec3(0.44, 0.25, 0.18);
      for (int i = 0; i < ${nl}; i++) { vec3 d = uLP[i] - P; float r2 = dot(d, d); vec3 L = d * inversesqrt(r2), I = uLC[i] / max(r2, 0.06), sh = i == 0 ? pow(vec3(max(key, 0.0) + 1e-4), vec3(0.72, 1.0, 1.08)) : vec3(1.0 - 0.6 * occ), n = vec3(dot(Ns, L), dot(nm, L), dot(Nd, L));
        vec3 f = max(vec3(0.0), (n + w) / (1.0 + w)); f = f * mix(vec3(1.0), f, 0.35) / (1.0 + 0.30 * w); E += I * (f * sh + T * thin * 0.9 * pow(max(0.0, dot(V, -normalize(L + Nd * 0.45))), 2.5));
        vec3 h = normalize(L + V); float nh = max(dot(Nd, h), 0.0), F = 0.028 + 0.972 * pow(1.0 - clamp(dot(V, h), 0.0, 1.0), 5.0); S += I * F * oil * (2.0 * pow(nh, 16.0) + 4.6 * pow(nh, 90.0)) * smoothstep(-0.05, 0.35, n.z) * (i == 0 ? key : 1.0); }
      return alb * E + S + roomN(reflect(-V, Nd)) * (0.03 + 0.42 * pow(1.0 - nv, 4.5)) * ao * min(oil, 1.2); }`;
  // 髪：一本ごとの筋に沿って二つのつやが走る（表で返る白いつやと、髪の中を通って色のついたつや）。奥の光は縁で透ける
  const HAIR = NOI + `
    vec3 hairLit(vec3 alb, vec3 N, vec3 T, vec3 P, vec3 V, float occ, float key, float s, float sf){
      roomAt(clamp(P - vec3(0.0, 1.0, 0.02), -0.45, 0.45)); float ao = 1.0 - occ, nv = clamp(dot(N, V), 0.0, 1.0); vec3 E = roomN(N) * aoTint(ao, min(alb, vec3(0.8))), S = vec3(0.0), T1 = normalize(T + N * (-0.10 + sf * 0.16)), T2 = normalize(T + N * (0.13 + sf * 0.16)), tc = alb / max(max(alb.r, max(alb.g, alb.b)), 0.05);
      for (int i = 0; i < ${nl}; i++) { vec3 d = uLP[i] - P; float r2 = dot(d, d); vec3 L = d * inversesqrt(r2), I = uLC[i] / max(r2, 0.06) * (i == 0 ? key : 1.0 - 0.75 * occ); float nl = dot(N, L), tl = dot(T, L); E += I * mix(max(0.0, (nl + 0.22) / 1.22) / 1.1, sqrt(max(0.0, 1.0 - tl * tl)) * smoothstep(-0.35, 0.6, nl) * 0.75, 0.4);
        vec3 h = normalize(L + V); float a = dot(T1, h), b = dot(T2, h), v = smoothstep(-0.12, 0.45, nl); S += I * v * (pow(max(0.0, 1.0 - a * a), 130.0) * max(0.0, 0.62 + 0.75 * s) * vec3(0.20) + pow(max(0.0, 1.0 - b * b), 30.0) * max(0.0, 0.60 + 0.65 * s) * tc * 0.17); }
      return alb * E + S * (1.0 - 0.5 * occ) + (roomN(-V) * tc * 0.30 + roomN(reflect(-V, N)) * 0.05) * pow(1.0 - nv, 2.6) * ao; }`;
  // 着物の布目：平織りの糸の太さむらと節（紬）。画は持たず、ここで作る
  const weave = () => {
    const n = 256, W = 44, p = n / W, px = new Uint8Array(n * n * 4), H = new Float32Array(n * n), TN = new Float32Array(n * n); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, TAU = Math.PI * 2;
    const th = () => Array.from({ length: W }, () => { const a = .10 * (r() * 2 - 1), k = 1 + Math.floor(r() * 3), f = r() * TAU, g = r() * TAU, sl = r() < .3 ? .9 : .28, L = new Float32Array(n), t = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / n * TAU, q = Math.max(0, Math.sin(u * k + f) * Math.sin(u * (k + 1) + g)) ** 2; L[i] = 1 + sl * .55 * q; t[i] = a + sl * .16 * q; } return { L, t }; }); const A1 = th(), B1 = th();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = Math.floor(x / p), j = Math.floor(y / p), a = Math.cos((x / p - i - .5) * 2.7), b = Math.cos((y / p - j - .5) * 2.7), top = (i + j) & 1, h1 = a * (top ? 1 : .42) * A1[i].L[y], h2 = b * (top ? .42 : 1) * B1[j].L[x], k = y * n + x; H[k] = Math.max(h1, h2); TN[k] = (h1 > h2 ? A1[i].t[y] : B1[j].t[x]) + .22 * (H[k] - .8); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]; px.set([128 - dx * 90, 128 - dy * 90, Math.max(0, Math.min(255, 128 + TN[k] * 255)), 255], k * 4); }
    const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
  };
  const uvScale = g => {   // 絵の 1 が布の何 m か（布目の細かさをそろえる）
    const P = g.attributes.position, U = g.attributes.uv, I = g.index; if (!U || !I) return [1, 1]; const a = new V3(), b = new V3(), c = new V3(), e = new V3(); let su = 0, sv = 0, w = 0; const st = Math.max(3, Math.floor(I.count / 900 / 3) * 3);
    for (let i = 0; i + 2 < I.count; i += st) { const x = I.getX(i), y = I.getX(i + 1), z = I.getX(i + 2); a.fromBufferAttribute(P, x); b.fromBufferAttribute(P, y).sub(a); c.fromBufferAttribute(P, z).sub(a); const u1 = U.getX(y) - U.getX(x), v1 = U.getY(y) - U.getY(x), u2 = U.getX(z) - U.getX(x), v2 = U.getY(z) - U.getY(x), d = u1 * v2 - u2 * v1; if (Math.abs(d) < 1e-9) continue; const ar = e.crossVectors(b, c).length(); su += ar * e.copy(b).multiplyScalar(v2).addScaledVector(c, -v1).length() / Math.abs(d); sv += ar * e.copy(c).multiplyScalar(u1).addScaledVector(b, -u2).length() / Math.abs(d); w += ar; }
    return w ? [su / w, sv / w] : [1, 1]; };
  const strand = g => {   // 髪の流れ（根もとから毛先への向き）と、房ごとの番号を、点ごとに求める
    if (g.attributes.aTan) return; const P = g.attributes.position, U = g.attributes.uv, I = g.index, n = P.count, T = new Float32Array(n * 3), R = new Int32Array(n), O = new Int8Array(n * 4); for (let i = 0; i < n; i++) R[i] = i; const root = i => { while (R[i] !== i) { R[i] = R[R[i]]; i = R[i]; } return i; };
    for (let k = 0; k + 2 < I.count; k += 3) { const a = I.getX(k), b = I.getX(k + 1), c = I.getX(k + 2), ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(b) - ax, by = P.getY(b) - ay, bz = P.getZ(b) - az, cx = P.getX(c) - ax, cy = P.getY(c) - ay, cz = P.getZ(c) - az, u1 = U.getX(b) - U.getX(a), u2 = U.getX(c) - U.getX(a), d = u1 * (U.getY(c) - U.getY(a)) - u2 * (U.getY(b) - U.getY(a)); R[root(b)] = root(a); R[root(c)] = root(a); if (Math.abs(d) < 1e-10) continue; const s = Math.sign(d), x = (cx * u1 - bx * u2) * s, y = (cy * u1 - by * u2) * s, z = (cz * u1 - bz * u2) * s; for (const i of [a, b, c]) { T[i * 3] += x; T[i * 3 + 1] += y; T[i * 3 + 2] += z; } }
    for (let i = 0; i < n; i++) { let x = T[i * 3], y = T[i * 3 + 1], z = T[i * 3 + 2]; const l = Math.hypot(x, y, z); if (l < 1e-9) { x = 0; y = -1; z = 0; } else { x /= l; y /= l; z /= l; } O[i * 4] = x * 127; O[i * 4 + 1] = y * 127; O[i * 4 + 2] = z * 127; O[i * 4 + 3] = (root(i) * 7919) % 127; } g.setAttribute('aTan', new THREE.BufferAttribute(O, 4, true));
    const G = new Map(), N = g.attributes.normal, S = new Float32Array(n), C = new V3(), B = new V3(), D = new V3(); for (let i = 0; i < n; i++) { const r = root(i); G.has(r) ? G.get(r).push(i) : G.set(r, [i]); }   // 房の芯からの横のずれ（m）
    for (const L of G.values()) for (const i of L) { const v = U.getY(i); C.set(0, 0, 0); let k = 0; for (const j of L) if (Math.abs(U.getY(j) - v) < .012) { C.x += P.getX(j); C.y += P.getY(j); C.z += P.getZ(j); k++; } C.multiplyScalar(1 / k); B.set(N.getX(i), N.getY(i), N.getZ(i)).cross(D.set(O[i * 4], O[i * 4 + 1], O[i * 4 + 2])).normalize(); S[i] = D.set(P.getX(i), P.getY(i), P.getZ(i)).sub(C).dot(B); } g.setAttribute('aLat', new THREE.BufferAttribute(S, 1)); };
  // ---- three.js の大きな光の式は使わない（明るさは上の式で決まる）。要らない所を抜いて、組み立てを軽くする（初めて開いた人を待たせない）
  const CUT = new RegExp('#include <(?:' + ['alphahash_pars', 'aomap_pars', 'lightmap_pars', 'iridescence', 'cube_uv_reflection', 'envmap_common_pars', 'envmap_physical_pars', 'lights_physical_pars', 'transmission_pars', 'clearcoat_pars', 'iridescence_pars', 'roughnessmap_pars', 'metalnessmap_pars', 'logdepthbuf_pars', 'clipping_planes_pars', 'clipping_planes', 'logdepthbuf', 'alphahash', 'roughnessmap', 'metalnessmap', 'lights_physical', 'aomap', 'transmission'].map(x => x + '_fragment').join('|') + '|clearcoat_normal_fragment_begin|clearcoat_normal_fragment_maps|lights_fragment_begin|lights_fragment_maps|lights_fragment_end)>', 'g');
  const slim = s => s.replace(CUT, '').replace('#include <lights_pars_begin>', 'uniform bool receiveShadow;').replace(/#ifdef USE_(?:SHEEN|CLEARCOAT)\s*\n[^#]*#endif/g, '').replace(/struct MToonMaterial \{[\s\S]*?#define Material_LightProbeLOD\( material \) \(0\)/, '');
  // ---- 碧（MToon）：明るさの計算だけを差しかえる
  const kind = n => /Headpiece/i.test(n) ? 'tama' : /EyeIris/i.test(n) ? 'iris' : /EyeWhite/i.test(n) ? 'white' : /EyeHighlight/i.test(n) ? 'hi' : /Brow|Lash|line|Mouth|Eye/i.test(n) ? 'eye' : /Face.*SKIN/i.test(n) ? 'face' : /SKIN|Body/i.test(n) ? 'skin' : /HAIR/i.test(n) ? 'hair' : /Haori/i.test(n) ? 'haori' : 'cloth';
  const T = { face: { a: [.735, .655, .605] }, skin: { a: [.73, .645, .59] }, iris: { p: 1, a: [.92, .92, .90] }, white: { p: 2, a: [.80, .765, .735] }, hi: { p: 3, a: [1.2, 1.15, 1.02] }, eye: { p: 0, a: [.80, .78, .76] }, hair: { a: [.92, .92, .92] }, cloth: { a: [.80, .78, .75] }, haori: { a: [.80, .78, .75] }, tama: { a: [.80, .78, .75] } };
  for (const k in K) if (T[k]) Object.assign(T[k], K[k]);   // 色合わせのときに外から値を渡せる
  const FROM = 'MToonMaterial material;', TO = '// -- Almost done!', LINK = ['uCamW', 'uSH', 'uLP', 'uLC', 'uHead', 'uFwd', 'uWorn', 'uWeave', 'uFold', 'uHdI'];
  const keep = m => { const c0 = m.clone; m.clone = function () { const c = c0.call(this); for (const u of LINK) c.uniforms[u] = S[u]; keep(c); return c; }; };   // 写しの材質にも、同じ灯りの値を渡す
  const FRAME = `vec3 d1 = dFdx(P_), d2 = dFdy(P_); vec2 t1 = dFdx(uv), t2 = dFdy(uv); float s_ = sign(t1.x * t2.y - t2.x * t1.y); vec3 T_ = d1 * t2.y - d2 * t1.y, B_ = d2 * t1.x - d1 * t2.x; T_ *= s_ * inversesqrt(max(dot(T_, T_), 1e-20)); B_ *= s_ * inversesqrt(max(dot(B_, B_), 1e-20));`;
  const PORE = k => `{ ${FRAME} vec2 p_ = uv * ${k}.0; float f_ = clamp(1.5 - fwidth(p_.x) * 1.2, 0.0, 1.0), a_ = n2(p_), l_ = n2(p_ * 0.045 + 3.0); if (f_ > 0.0) Nd = normalize(Nd + (T_ * (n2(p_ + vec2(0.4, 0.0)) - a_) + B_ * (n2(p_ + vec2(0.0, 0.4)) - a_)) * 0.055 * f_); oil *= 1.0 + 0.25 * a_ * f_; alb_ *= 1.0 + vec3(0.006, 0.014, 0.017) * l_ + vec3(0.006, 0.012, 0.014) * a_ * f_; }`;   // 肌のきめと、ごく弱い色むら
  const GLS = NL.map((l, i) => `uGl[${i}] = ${(i === 0 ? .85 : l.g === 2 && l.p[0] > 0 ? .30 : 0).toFixed(2)};`).join(' ');   // 目に映る灯は二つ：主の灯と、右のろうそく
  const BODY = {
    face: `vec3 Hs = normalize(H_ + 0.45 * uFwd); vec2 f = uv, g = vec2(abs(f.x - 0.5), f.y), q; float oil, thin;
      q = (g - vec2(0.225, 0.615)) / vec2(0.082, 0.070); float cheek = exp(-dot(q, q)); q = (f - vec2(0.5, 0.652)) / vec2(0.024, 0.030); float nose = exp(-dot(q, q)); q = (f - vec2(0.5, 0.872)) / vec2(0.070, 0.040); float chin = exp(-dot(q, q)); q = (g - vec2(0.158, 0.462)) / vec2(0.090, 0.040); float sock = exp(-dot(q, q)); q = (g - vec2(0.050, 0.520)) / vec2(0.026, 0.062); float brg = exp(-dot(q, q)); q = (f - vec2(0.5, 0.692)) / vec2(0.030, 0.013); float und = exp(-dot(q, q)); q = (f - vec2(0.5, 0.802)) / vec2(0.055, 0.017); float ul = exp(-dot(q, q)); q = (f - vec2(0.5, 0.757)) / vec2(0.080, 0.027); float lip = exp(-dot(q, q) * 1.5); q = (f - vec2(0.5, 0.56)) / vec2(0.075, 0.24); float tz = exp(-dot(q, q)); float ear = step(0.29, g.x) * (1.0 - step(0.15, f.y) + step(0.885, f.y));
      alb_ *= mix(vec3(1.0), vec3(1.0, 0.70, 0.63), min(1.0, cheek * 0.34 + nose * 0.20 + chin * 0.12 + ear * 0.26 + sock * 0.12)); alb_ *= mix(vec3(1.0), vec3(0.96, 0.66, 0.62), lip * 0.42); occ_ = 1.0 - (1.0 - occ_ * 0.78) * (1.0 - 0.12 * sock - 0.17 * brg - 0.30 * und - 0.12 * ul);   // 血の色と、目もと・鼻・口もとの浅い陰
      float fl = clamp(nose * 1.6 + lip + ear, 0.0, 1.0); vec3 Nd = normalize(mix(N_, Hs, mix(0.30, 0.04, fl))), Ns = normalize(mix(N_, Hs, 0.52)); oil = 0.55 + 0.75 * tz + 0.35 * cheek + 1.5 * lip; thin = ear * 0.30 + 0.06 * nose + 0.05 * pow(1.0 - clamp(dot(Nd, V_), 0.0, 1.0), 2.0); key_ = mix(key_, 1.0, 0.42);
      ${PORE(760)}
      vec3 col = skinLit(alb_, Ns, Nd, P_, V_, occ_, key_, oil, thin);`,
    skin: `vec3 Nd = N_, Ns = N_; float oil = 0.75, ed = 1.0 - clamp(dot(N_, V_), 0.0, 1.0), hd = smoothstep(1.02, 0.96, P_.y), thin = hd * (0.10 + 0.62 * pow(ed, 1.5)) + 0.05 * ed; alb_ *= mix(vec3(1.0), vec3(1.0, 0.76, 0.70), hd * (0.10 + 0.45 * ed)); occ_ *= 0.92;
      ${PORE(900)}
      vec3 col = skinLit(alb_, Ns, Nd, P_, V_, occ_, key_, oil, thin);`,
    eye: `vec3 m_ = (uHdI * vec4(P_, 1.0)).xyz; vec2 e_ = vec2(abs(m_.x) - 0.0378, m_.y - 1.5713); float top = 0.0076 - 0.0080 * pow(clamp((-0.0005 - e_.x) / 0.0115, 0.0, 1.6), 2.0) - 0.003 * smoothstep(0.014, 0.022, e_.x), lid = smoothstep(top - 0.0095, top + 0.0005, e_.y); float uGl[${nl}]; ${GLS} vec3 S_ = vec3(0.0); float k_ = uPart.x; N_ = normalize(uFwd + 0.35 * H_); mat3 Mi = transpose(mat3(uHdI));
      if (k_ > 0.5 && k_ < 2.5) { vec2 c = k_ < 1.5 ? vec2((fract(uv.x * 2.0) - 0.5) / 0.217, (0.51 - uv.y) / 0.245) : vec2(m_.x - sign(m_.x) * 0.0390, e_.y) / 0.0185; float r = length(c); vec3 Nc = normalize(Mi * vec3(c * (k_ < 1.5 ? 0.80 : 0.62), 1.0)); alb_ *= mix(vec3(1.0), vec3(0.40, 0.355, 0.345), lid);   // 上まぶたとまつげの影
        if (k_ < 1.5) { vec3 kd = mat3(uHdI) * normalize(uLP[0] - P_); float cs = max(0.0, -dot(c / max(r, 0.01), normalize(kd.xy + 1e-4))) * smoothstep(0.30, 0.78, r) * smoothstep(1.02, 0.84, r); alb_ *= (1.0 + 0.95 * cs) * mix(1.0, 0.22, smoothstep(0.80, 1.0, r)); }   // 虹彩：縁は暗く、光は入った側と反対に集まる
        else alb_ *= (1.0 - 0.34 * smoothstep(0.55, 1.15, abs(c.x - 0.10 * sign(m_.x)))) * mix(vec3(1.0), vec3(1.0, 0.88, 0.85), smoothstep(0.75, 1.1, abs(c.x)));
        N_ = normalize(mix(N_, Nc, 0.5)); for (int i = 0; i < ${nl}; i++) { vec3 d = uLP[i] - P_; float r2 = dot(d, d), nh = max(0.0, dot(Nc, normalize(d * inversesqrt(r2) + V_))); vec3 I = uLC[i] / max(r2, 0.06); float b = max(I.r, max(I.g, I.b)); S_ += I / max(b, 1e-4) * min(1.0, b * 5.0) * (uGl[i] * smoothstep(0.9976, 0.9993, nh) + 0.10 * pow(nh, 180.0)) * (1.0 - 0.7 * lid); }   // 目に映る、ろうそくと灯
        S_ += roomE(reflect(-V_, Nc), clamp(P_ - vec3(0.0, 1.0, 0.02), -0.45, 0.45)) * (0.035 + 0.25 * pow(1.0 - clamp(dot(Nc, V_), 0.0, 1.0), 4.0)); }
      if (k_ > 2.5) alb_ *= 0.72 * (1.0 - 0.4 * lid);
      vec3 col = roomLit(alb_, N_, P_, V_, occ_ * 0.5, mix(key_, 1.0, 0.45), vec4(0.0), vec2(0.0, 8.0)) + S_;`,
    hair: `vec3 T0 = mat3(uCamW) * vTan.xyz; T0 -= N_ * dot(T0, N_); T0 *= inversesqrt(max(dot(T0, T0), 1e-5)); float lk = vTan.w * 97.31, su = (vLat + 0.0009 * sin(uv.y * 6.0 + lk) + 0.0004 * sin(uv.y * 17.0 + lk * 2.3)) * 4600.0 + lk * 11.0, fs = fwidth(vLat) * 4600.0;
      float a1 = n1(su) * clamp(1.5 - fs * 1.3, 0.0, 1.0), a2 = n1(su * 0.36 + 31.0) * clamp(1.5 - fs * 0.47, 0.0, 1.0), a3 = n1(su * 0.12 + 77.0) * clamp(1.5 - fs * 0.156, 0.0, 1.0), a4 = n1(su * 0.042 + 12.0), st = a1 * 0.42 + a2 * 0.55 + a3 * 0.55 + a4 * 0.35, lt = h1(vTan.w * 127.0 + 3.0);
      N_ = normalize(mix(N_, H_, 0.22) + cross(T0, N_) * (a1 * 0.16 + a2 * 0.22 + a3 * 0.24)); alb_ *= (0.88 + 0.22 * lt) * mix(vec3(1.0), vec3(0.90, 1.0, 1.05), lt) * (1.0 + 0.20 * st) * (1.0 - 0.34 * smoothstep(0.30, 1.0, -st)); occ_ = 1.0 - (1.0 - occ_) * (1.0 - 0.25 * smoothstep(0.35, 1.1, -st));
      vec3 col = hairLit(alb_, N_, T0, P_, V_, min(1.0, occ_ * 1.12), key_, st, a2 * 0.6 + a3 * 0.6 + a4 * 0.5);`,
    cloth: `{ ${FRAME} vec3 fo = texture2D(uFold, vec2(clamp(uv.x, 0.002, 0.998) * 0.5 + uWv.w, uv.y)).xyz; vec2 tl = (fo.xy - 0.502) * 2.0 * uPart.z; vec3 w_ = texture2D(uWeave, uv * uWv.xy).xyz - 0.5; N_ = normalize(N_ + T_ * tl.x + B_ * tl.y); N_ = normalize(N_ + (T_ * w_.x + B_ * w_.y) * uWv.z); alb_ *= 1.0 + w_.z * 0.55; occ_ = 1.0 - (1.0 - occ_) * mix(1.0, fo.z, 0.8); }   // 折りじわ（布の計算）と布目
      if (uPart.y > 0.5) alb_ = mix(vec3(0.014, 0.012, 0.012), alb_, smoothstep(0.045, 0.13, diffuseColor.a));
      vec3 col = roomLit(alb_, N_, P_, V_, occ_, key_, uPart, vec2(0.0, 8.0));`,
    tama: `vec3 col = roomLit(alb_, N_, P_, V_, occ_ * 0.7, mix(key_, 1.0, 0.2), vec4(0.0), vec2(0.16, 38.0)) + roomE(reflect(-V_, N_), clamp(P_ - vec3(0.0, 1.0, 0.02), -0.45, 0.45)) * (0.05 + 0.5 * pow(1.0 - clamp(dot(N_, V_), 0.0, 1.0), 4.0));`,
  };
  const CODE = { iris: 'eye', white: 'eye', hi: 'eye', haori: 'cloth' }, LIB = { face: SKIN, skin: SKIN, hair: HAIR };
  const aoiMat = (m, geo) => {
    const f = m?.fragmentShader, i = f?.indexOf(FROM) ?? -1, j = i < 0 ? -1 : f.indexOf(TO, i); if (j < 0 || m.uniforms.uSH) return;
    const k = kind(m.name || ''), c = CODE[k] || k, sc = c === 'cloth' && geo ? uvScale(geo) : [1, 1]; if (c === 'hair') strand(geo);
    m.fragmentShader = slim(f.slice(0, i)).replace('void main() {', `${LIT}\n${LIB[c] || ''}\nuniform vec3 uHead; uniform vec3 uFwd; uniform mat4 uHdI; uniform float uWorn; uniform vec4 uPart; uniform vec3 uAlb; uniform vec4 uWv; uniform sampler2D uWeave; uniform sampler2D uFold; varying vec2 vOcc; ${c === 'hair' ? 'varying vec4 vTan; varying float vLat;' : ''}\nvoid main() {`) + `
  vec3 P_ = (uCamW * vec4(-vViewPosition, 1.0)).xyz, N_ = normalize(mat3(uCamW) * normal), V_ = normalize(uCamW[3].xyz - P_), H_ = normalize(P_ - uHead); float occ_ = mix(vOcc.y, vOcc.x, uWorn), key_ = 1.0; vec3 alb_ = diffuseColor.rgb * uAlb;
  #if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0 && NUM_SPOT_LIGHT_COORDS > 0
  if (receiveShadow) key_ = getShadow( spotShadowMap[ 0 ], spotLightShadows[ 0 ].shadowMapSize, spotLightShadows[ 0 ].shadowIntensity, spotLightShadows[ 0 ].shadowBias, spotLightShadows[ 0 ].shadowRadius, vSpotLightCoord[ 0 ] );
  #endif
  ${BODY[c]}
  col = clamp(col + totalEmissiveRadiance, vec3(0.0), vec3(24.0));
  ` + f.slice(j);
    m.vertexShader = m.vertexShader.replace('void main() {', `attribute vec2 aOcc; varying vec2 vOcc; ${c === 'hair' ? 'attribute vec4 aTan; varying vec4 vTan; attribute float aLat; varying float vLat;' : ''}\nvoid main() { vOcc = aOcc; ${c === 'hair' ? 'vLat = aLat;' : ''}`);
    if (c === 'hair') m.vertexShader = m.vertexShader.replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n  { vec3 q = aTan.xyz;\n  #ifdef USE_SKINNING\n  q = ( skinMatrix * vec4( q, 0.0 ) ).xyz;\n  #endif\n  vTan = vec4( normalMatrix * q, aTan.w ); }`);
    Object.assign(m.uniforms, S); const t = T[k]; m.uniforms.uAlb = { value: new V3(...t.a) }; m.uniforms.uPart = { value: c === 'cloth' ? new V4(0, k === 'haori' ? 1 : 0, /Haori|Tops_01_CLOTH_01/i.test(m.name) ? K.fold ?? 1.65 : 0, 1) : new V4(t.p || 0, 0, 0, 0) };
    m.uniforms.uWv = { value: new V4(sc[0] / .06, sc[1] / .06, K.weave ?? .9, k === 'haori' ? .5 : 0) };
    for (const x of ['shadeMultiplyTexture', 'matcapTexture', 'rimMultiplyTexture', 'shadingShiftTexture']) if (m[x]) m[x] = null;   // この陰影では使わない画（送る量と、式の種類が減る）
    if (m.isOutline) m.visible = !!K.outline;   // 絵の輪郭線は引かない（縁は光で見せる）
    keep(m); m.needsUpdate = true;
  };
  let head = null, f0 = null, worn = null, occP = null, foldP = null, rb = null, bi = null; const OG = [], Q = new THREE.Quaternion(), M4 = new THREE.Matrix4();
  const occ = async () => { const [b, j] = await Promise.all([fetch(dir + 'aoi.bin' + ver).then(r => r.arrayBuffer()), fetch(dir + 'aoi.json' + ver).then(r => r.json())]); return [new Uint8Array(b), j]; };
  const fold = async () => { const b = await fetch(dir + 'shiwa.webp' + ver).then(r => { if (!r.ok) throw new Error('折りじわの画がない'); return r.blob(); }), bm = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(bm); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const flat = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
  // ---- ふつうの材質（めくり・扇子・手ぬぐい）
  const white = () => { if (!white.t) { white.t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.t.needsUpdate = true; } return white.t; };
  const mat = (m, { rough = 26, gloss = .02, sheen = 0, k = 1, glow = null, uni = null, head = '' } = {}) => {
    if (!m?.isMeshStandardMaterial || m.userData.hikari) return m; m.userData.hikari = true; const prev = m.onBeforeCompile, uMt = { value: new V4(rough, gloss, sheen, k) }; m.envMapIntensity = 0; m.map ||= white(); if (!glow) m.emissiveMap = null;
    m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); Object.assign(sh.uniforms, { uCamW: S.uCamW, uSH: S.uSH, uLP: S.uLP, uLC: S.uLC, uMt }, uni || {}); sh.fragmentShader = slim(sh.fragmentShader).replace('void main() {', LIT + '\nuniform vec4 uMt;' + head + '\nvoid main() {').replace('#include <opaque_fragment>', `
      { vec3 P_ = (uCamW * vec4(-vViewPosition, 1.0)).xyz, N_ = normalize(mat3(uCamW) * normal), V_ = normalize(uCamW[3].xyz - P_), alb_ = diffuseColor.rgb * uMt.w; float key_ = 1.0;
      #if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
      if (receiveShadow) key_ = getShadow( spotShadowMap[ 0 ], spotLightShadows[ 0 ].shadowMapSize, spotLightShadows[ 0 ].shadowIntensity, spotLightShadows[ 0 ].shadowBias, spotLightShadows[ 0 ].shadowRadius, vSpotLightCoord[ 0 ] );
      #endif
      ${glow || `outgoingLight = roomLit(alb_, N_, P_, V_, 0.0, key_, vec4(0.0, 0.0, 0.0, uMt.z), uMt.yx);`}
      }
      #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'hikari' + (glow || ''); m.needsUpdate = true; return m;
  };
  return {
    S, LIT, mat, begin() { occP ||= occ().catch(e => { console.warn('碧の陰が届かない', e); return null; }); foldP ||= fold().catch(e => { console.warn(e); return null; }); },
    prop(o, opt) { o?.traverse(q => { if (q.isMesh) for (const m of [].concat(q.material)) mat(m, opt); }); },
    async aoi(vrm, breath = async () => {}) {   // 碧が届いたら、写しを作る前に
      this.begin(); S.uWeave.value = weave(); S.uFold.value = flat(); const ms = []; vrm.scene.traverse(o => { if (o.isMesh) ms.push(o); });
      for (const o of ms) for (const m of [].concat(o.material)) { await breath(); aoiMat(m, o.geometry); if (!worn && /Haori/i.test(m?.name || '')) worn = o; }
      head = vrm.humanoid.getNormalizedBoneNode('head'); vrm.scene.updateMatrixWorld(true); f0 = new V3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(Q).invert());
      rb = vrm.humanoid.getRawBoneNode('head'); for (const o of ms) { const i = o.skeleton?.bones.indexOf(rb) ?? -1; if (i >= 0) { bi = o.skeleton.boneInverses[i].clone().multiply(o.bindMatrix); break; } }
      const [O, F] = await Promise.all([occP, foldP]); if (F) S.uFold.value = F; let at = 0; if (O) for (const [n, c] of O[1]) { const m = ms.shift(); if (!m || m.geometry.attributes.position.count !== c) { console.warn('碧の陰の並びが違う', n, c, m?.name); break; } m.geometry.setAttribute('aOcc', new THREE.BufferAttribute(O[0].subarray(at, at + c * 2), 2, true)); OG.push(m.geometry); at += c * 2; }
    },
    light(house, stage, l, r) {
      const w = [house * GAIN[0], stage * GAIN[1], (l + r) / 2 * GAIN[2]];
      for (let i = 0; i < 36; i++) { let x = 0, y = 0, z = 0; for (let g = 0; g < 3; g++) { const c = A.sh[g][i]; x += c[0] * w[g]; y += c[1] * w[g]; z += c[2] * w[g]; } n9[i].set(x, y, z); }
      NL.forEach((L, i) => { const k = (L.g === 2 ? (L.p[0] < 0 ? l : r) * GAIN[2] : w[L.g]); S.uLC.value[i].set(L.c[0] * k, L.c[1] * k, L.c[2] * k); });
    },
    update(camera) {
      camera.updateMatrixWorld(); S.uCamW.value.copy(camera.matrixWorld); if (head) { head.getWorldPosition(S.uHead.value); S.uHead.value.y += .075; S.uFwd.value.copy(f0).applyQuaternion(head.getWorldQuaternion(Q)); if (rb && bi) { rb.updateWorldMatrix(true, false); S.uHdI.value.copy(M4.multiplyMatrices(rb.matrixWorld, bi).invert()); } } if (worn) S.uWorn.value += ((worn.visible ? 1 : 0) - S.uWorn.value) * .08;
    },
  };
}
