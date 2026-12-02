// Процедурная «гладко-реалистичная» карта видимой стороны Луны.
// Моря размещены по реальным селенографическим координатам, края мягкие, кратеров нет.
(function () {
  const DEG = Math.PI / 180;
  const W = 1024, H = 512;

  // [широта, долгота, радиус°, тёмность 0..1]
  const MARIA = [
    // Океан Бурь — несколько пятен для неровной формы
    [24, -52, 15, 0.8], [12, -58, 16, 0.8], [-2, -48, 12, 0.75], [32, -62, 12, 0.7], [4, -38, 9, 0.7], [-12, -50, 9, 0.65],
    [40, -45, 9, 0.65], [18, -42, 10, 0.75], [-20, -45, 6, 0.6],
    [33, -16, 11, 0.95],   // Море Дождей
    [28, 17.5, 8.5, 1.0],  // Море Ясности
    [8.5, 31.4, 9.5, 0.95],// Море Спокойствия
    [17, 59, 5.5, 1.0],    // Море Кризисов
    [-7.8, 51.3, 7.5, 0.8],// Море Изобилия
    [-15.2, 35.5, 3.8, 0.85], // Море Нектара
    [-21, -16.6, 7.5, 0.75],  // Море Облаков
    [-10.5, -22.3, 4.5, 0.7], // Море Познанное
    [-24.4, -38.6, 4.2, 0.9], // Море Влажности
    [7.5, -30.9, 4.5, 0.65],  // Море Островов
    [13.3, 3.6, 3.2, 0.8],    // Море Паров
    [2, 1, 2.2, 0.6],         // Залив Центральный
    [5, 25, 3, 0.6],
    [1.3, 87, 3, 0.65], [13.3, 86.2, 3, 0.55], // Моря Смита и Краевое
    [-5.5, -68.3, 2, 1.0],    // Гримальди
    [-20, -76, 2.5, 0.55],    // Море Восточное (край)
  ];
  // Море Холода — вытянутое
  for (let lo = -45; lo <= 40; lo += 8) MARIA.push([56 + Math.sin(lo * DEG * 3) * 2, lo, 4.2, 0.7]);

  // Яркие кратеры [широта, долгота, радиус°, яркость]
  const BRIGHT = [
    [-43.3, -11.2, 1.6, 0.35],  // Тихо
    [9.6, -20.1, 1.3, 0.22],    // Коперник
    [8.1, -38.0, 0.9, 0.18],    // Кеплер
    [23.7, -47.4, 0.7, 0.4],    // Аристарх
    [-8.9, 61.1, 0.6, 0.15], [-21.2, 47.7, 0.6, 0.1]
  ];

  function vec(lat, lon) {
    const a = lat * DEG, b = lon * DEG;
    return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
  }

  // Простой 3D value-noise без швов на сфере
  function hash(x, y, z) {
    let h = x * 374761393 + y * 668265263 + z * 2147483647;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const s = t => t * t * (3 - 2 * t);
    const u = s(xf), v = s(yf), w = s(zf);
    let r = 0;
    for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) {
      const wt = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
      r += wt * hash(xi + dx, yi + dy, zi + dz);
    }
    return r;
  }
  function fbm(p, oct) {
    let a = 0.5, f = 1, s = 0;
    for (let i = 0; i < oct; i++) { s += a * noise3(p[0] * f, p[1] * f, p[2] * f); a *= 0.5; f *= 2.03; }
    return s;
  }

  function build() {
    const data = new Float32Array(W * H);
    const maria = MARIA.map(m => ({ v: vec(m[0], m[1]), r: m[2] * 1.18 * DEG, k: m[3] * 0.9 }));
    const bright = BRIGHT.map(m => ({ v: vec(m[0], m[1]), r: m[2] * DEG, k: m[3] }));
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H;
      for (let i = 0; i < W; i++) {
        const lon = -180 + (i + 0.5) * 360 / W;
        const p0 = vec(lat, lon);
        // Искажаем координаты шумом, чтобы края морей были рваными, а не круглыми
        const wx = fbm([p0[0] * 2.2 + 5, p0[1] * 2.2, p0[2] * 2.2], 4) - 0.5;
        const wy = fbm([p0[0] * 2.2, p0[1] * 2.2 + 9, p0[2] * 2.2], 4) - 0.5;
        const wz = fbm([p0[0] * 2.2, p0[1] * 2.2, p0[2] * 2.2 + 13], 4) - 0.5;
        let p = [p0[0] + wx * 0.22, p0[1] + wy * 0.22, p0[2] + wz * 0.22];
        const pl = Math.hypot(p[0], p[1], p[2]); p = p.map(c => c / pl);
        const n1 = fbm([p[0] * 3 + 11, p[1] * 3 + 7, p[2] * 3 + 3], 4);
        const n2 = fbm([p[0] * 9, p[1] * 9, p[2] * 9], 3);
        // Неровность краёв морей
        const warp = (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.3;
        let dark = 0;
        for (const m of maria) {
          const d = p[0] * m.v[0] + p[1] * m.v[1] + p[2] * m.v[2];
          if (d < Math.cos(m.r * 1.9)) continue;
          const ang = Math.acos(Math.min(1, d)) / m.r + warp;
          const w = ang < 0.55 ? 1 : ang > 1.45 ? 0 : 1 - (ang - 0.55) / 0.9;
          const ws = w * w * (3 - 2 * w);
          dark = Math.max(dark, ws * m.k);
        }
        let shine = 0;
        for (const b of bright) {
          const d = p0[0] * b.v[0] + p0[1] * b.v[1] + p0[2] * b.v[2];
          if (d < Math.cos(b.r * 6)) continue;
          const ang = Math.acos(Math.min(1, d)) / b.r;
          shine += b.k * Math.exp(-ang * ang * 0.7) + b.k * 0.25 * Math.exp(-ang * 0.35);
        }
        // Нагорья светлые, с мягкой пятнистостью; моря тёмные
        const highland = 0.80 + (n2 - 0.5) * 0.14 + (n1 - 0.5) * 0.08;
        const mare = 0.54 + (n2 - 0.5) * 0.10 + (n1 - 0.5) * 0.06;
        let a = highland * (1 - dark) + mare * dark + shine;
        data[j * W + i] = Math.min(1.15, Math.max(0.2, a));
      }
    }
    return { data, W, H };
  }

  let tex = null;
  function get() { if (!tex) tex = build(); return tex; }

  function sample(t, lat, lon) { // радианы
    const x = (lon / (2 * Math.PI) + 0.5) * t.W - 0.5;
    const y = (0.5 - lat / Math.PI) * t.H - 0.5;
    const x0 = Math.floor(x), y0 = Math.max(0, Math.min(t.H - 2, Math.floor(y)));
    const fx = x - x0, fy = Math.min(1, Math.max(0, y - y0));
    const xa = ((x0 % t.W) + t.W) % t.W, xb = (xa + 1) % t.W;
    const d = t.data, r0 = y0 * t.W, r1 = r0 + t.W;
    return (d[r0 + xa] * (1 - fx) + d[r0 + xb] * fx) * (1 - fy) + (d[r1 + xa] * (1 - fx) + d[r1 + xb] * fx) * fy;
  }

  MT.texture = { get, sample };
})();
