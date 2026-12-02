// Цвет Луны после прохождения света через атмосферу.
// Рэлеевское рассеяние + аэрозоли (Ångström) + озон, воздушная масса по Kasten–Young.
(function () {
  const DEG = Math.PI / 180;
  const L = [0.61, 0.55, 0.47];             // мкм: R, G, B
  const OZONE = [0.040, 0.027, 0.006];      // оптическая толщина озона ~300 DU
  const ANGSTROM = 1.3;
  const MOON = [1.0, 0.955, 0.90];          // собственный цвет Луны (слегка тёплый), линейный RGB

  function rayleigh(l, p) {
    return 0.008569 * Math.pow(l, -4) * (1 + 0.0113 * Math.pow(l, -2) + 0.00013 * Math.pow(l, -4)) * (p / 1013.25);
  }
  function airmass(altDeg) {
    const h = Math.max(altDeg, -0.6);
    const z = 90 - h;
    return 1 / (Math.cos(z * DEG) + 0.50572 * Math.pow(96.07995 - z, -1.6364));
  }
  // Оценка аэрозольной толщины по влажности, если нет прямых данных.
  function hygro(rh) { const x = Math.min(Math.max(rh / 100, 0), 0.95); return Math.pow((1 - x) / 0.5, -0.6); }
  function aodFrom(sample) {
    const rh = Number.isFinite(sample.rh) ? sample.rh : 55;
    if (Number.isFinite(sample.aod)) return sample.aod;
    return 0.12 * hygro(rh);
  }
  function transmission(altDeg, p, aod) {
    const X = airmass(altDeg);
    return L.map((l, i) => Math.exp(-(rayleigh(l, p) + aod * Math.pow(l / 0.55, -ANGSTROM) + OZONE[i]) * X));
  }
  // Глаз адаптируется: белой считаем Луну в зените при чистом воздухе.
  const REF = transmission(90, 1013.25, 0.08);

  // Возвращает {rgb:[0..1] sRGB оттенок, bright:0..1, chroma:[log r/g, log b/g]}
  function moonColor(altDeg, sample) {
    sample = sample || {};
    const p = Number.isFinite(sample.p) ? sample.p : 1013;
    const aod = aodFrom(sample);
    const T = transmission(altDeg, p, aod);
    const lin = MOON.map((c, i) => c * T[i] / REF[i]);
    const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    const mx = Math.max(...lin);
    const hue = lin.map(c => c / mx);
    const srgb = hue.map(c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
    // Яркость воспринимается сглаженно — глаз адаптируется к темноте
    const bright = Math.min(1, Math.max(0.5, Math.pow(lum, 0.22)));
    return { rgb: srgb, bright, chroma: [Math.log(lin[0] / lin[1]), Math.log(lin[2] / lin[1])], aod, airmass: airmass(altDeg) };
  }

  function colorName(c) {
    const r = c.rgb[0], b = c.rgb[2];
    const ratio = b / r;
    if (ratio > 0.86) return 'white';
    if (ratio > 0.72) return 'yellowish';
    if (ratio > 0.5) return 'yellow';
    if (ratio > 0.2) return 'orange';
    return 'red';
  }

  function chromaDist(a, b) {
    return Math.hypot(a.chroma[0] - b.chroma[0], a.chroma[1] - b.chroma[1]);
  }

  MT.color = { moonColor, colorName, chromaDist, airmass, aodFrom };
})();
