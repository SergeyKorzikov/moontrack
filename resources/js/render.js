// Отрисовка диска Луны на canvas.
// Экранная система: x вправо, y вверх (к зениту), z к наблюдателю.
(function () {
  function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  // opts: { state, color:{rgb,bright}, radiusFrac, squash, below, glow, fade }
  function draw(canvas, opts) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const Wc = canvas.width, Hc = canvas.height;
    // Холст непрозрачный и чёрный, как фон приложения: свет Луны складывается со свечением
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, Wc, Hc);
    const st = opts.state;
    const tex = MT.texture.get();

    const cx = Wc / 2, cy = Hc / 2;
    const R = Math.min(Wc, Hc) / 2 * opts.radiusFrac;
    const Ry = R * (opts.squash || 1);
    const tint = opts.color ? opts.color.rgb : [1, 0.97, 0.93];
    const bright = opts.color ? opts.color.bright : 1;
    const below = !!opts.below;

    // Направление на Солнце
    const i = st.phaseAngle * Math.PI / 180;
    const th = st.brightLimbFromZenith;
    const sx = -Math.sin(th) * Math.sin(i), sy = Math.cos(th) * Math.sin(i), sz = Math.cos(i);

    // Базис Луны на экране: север n, восток e (селенографический восток виден справа при севере вверху)
    const pn = st.northFromZenith;
    const nx = -Math.sin(pn), ny = Math.cos(pn);
    const ex = ny, ey = -nx;

    // Либрация: центр диска смотрит в точку (libLat, libLon)
    const la = st.libLat * Math.PI / 180, lo = st.libLon * Math.PI / 180;
    const f = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
    let u = [-f[1] * f[0], 1 - f[1] * f[1], -f[1] * f[2]];
    const ul = Math.hypot(u[0], u[1], u[2]); u = u.map(c => c / ul);
    const r = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];

    // Пепельный свет: освещённость Земли, видимая с Луны
    const earthLit = (1 - Math.cos(i)) / 2;
    const earthshine = opts.small ? 0 : 0.045 * Math.pow(earthLit, 1.6);

    // Свечение вокруг
    if (opts.glow && !below) {
      const g = 0.10 + 0.32 * st.illum;
      const outer = Math.min(R * 1.9, Math.min(Wc, Hc) / 2 - 1);
      const grad = ctx.createRadialGradient(cx, cy, Math.min(R * 0.8, outer * 0.6), cx, cy, outer);
      const c = tint.map(v => Math.round(v * 255 * bright));
      grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(g * bright).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, Wc, Hc);
    }

    const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(Wc, Math.ceil(cx + R + 2));
    const y0 = Math.max(0, Math.floor(cy - Ry - 2)), y1 = Math.min(Hc, Math.ceil(cy + Ry + 2));
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    const img = ctx.getImageData(x0, y0, w, h);
    const px = img.data;
    const fade = opts.fade == null ? 1 : opts.fade;

    for (let yy = 0; yy < h; yy++) {
      const Y = (cy - (y0 + yy + 0.5)) / Ry;
      for (let xx = 0; xx < w; xx++) {
        const X = (x0 + xx + 0.5 - cx) / R;
        const d2 = X * X + Y * Y;
        if (d2 > 1.0) continue;
        // сглаживание края
        const edge = Math.min(1, (1 - Math.sqrt(d2)) * R * 1.0 + 0.5);
        const Z = Math.sqrt(Math.max(0, 1 - d2));
        // Освещение (Ломмель–Зелигер — плоский вид полной Луны)
        const mu0 = X * sx + Y * sy + Z * sz;
        const mu = Z;
        const term = smooth(-0.012, 0.02, mu0);
        // Ломмель–Зелигер, смягчённый: у терминатора Луна заметно ярче, чем в чистой модели
        let L = mu0 > 0 ? 0.5 + 0.5 * Math.sqrt(2 * mu0 / (mu0 + mu + 1e-6)) : 0.5;
        L = Math.min(1.1, L) * term;
        // Селенографические координаты
        const mx = X * ex + Y * ey, my = X * nx + Y * ny;
        const s0 = mx * r[0] + my * u[0] + Z * f[0];
        const s1 = mx * r[1] + my * u[1] + Z * f[1];
        const s2 = mx * r[2] + my * u[2] + Z * f[2];
        const lat = Math.asin(Math.max(-1, Math.min(1, s1)));
        const lon = Math.atan2(s0, s2);
        const alb = MT.texture.sample(tex, lat, lon);
        // Лёгкое затемнение к краю
        const limb = 0.88 + 0.12 * Z;
        const raw = alb * limb * (L * bright + earthshine * (1 - term)) * 0.86;
        const val = raw < 0.8 ? raw : 0.8 + 0.2 * Math.tanh((raw - 0.8) / 0.2); // мягкое ограничение без пересвета
        const k = (yy * w + xx) * 4;
        let R8, G8, B8;
        if (below) {
          const g = Math.min(1, val) * 150;
          R8 = G8 = B8 = g;
        } else {
          R8 = Math.min(255, 255 * val * tint[0]);
          G8 = Math.min(255, 255 * val * tint[1]);
          B8 = Math.min(255, 255 * val * tint[2]);
          // пепельный свет — холодноватый
          if (earthshine > 0 && term < 1) {
            const es = alb * earthshine * (1 - term) * 255;
            R8 = R8 * 1 + es * 0.0; G8 += es * 0.05; B8 += es * 0.18;
          }
        }
        const a = Math.max(0, Math.min(1, edge)) * fade;
        // свет Луны складывается со свечением (тёмная сторона не закрывает его)
        px[k] = Math.min(255, px[k] + R8 * a);
        px[k + 1] = Math.min(255, px[k + 1] + G8 * a);
        px[k + 2] = Math.min(255, px[k + 2] + B8 * a);
        px[k + 3] = 255;
      }
    }
    ctx.putImageData(img, x0, y0);

    // Контур для Луны под горизонтом
    if (below) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.setLineDash([4 * (Wc / 600 + 0.5), 6 * (Wc / 600 + 0.5)]);
      ctx.lineWidth = Math.max(1, Wc / 400);
      ctx.beginPath();
      ctx.ellipse(cx, cy, R, Ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  MT.render = { draw };
})();
