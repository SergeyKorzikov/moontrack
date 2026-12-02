// Астрономия Луны для наблюдателя: положение, фаза, ориентация на небе, размер, рефракция.
(function () {
  const A = window.Astronomy;
  const DEG = Math.PI / 180;
  const MOON_R_KM = 1737.4;

  // Позиционный угол направления на точку (ra2,dec2) от точки (ra1,dec1), счёт от севера через восток.
  function positionAngle(ra1, de1, ra2, de2) {
    return Math.atan2(
      Math.cos(de2) * Math.sin(ra2 - ra1),
      Math.sin(de2) * Math.cos(de1) - Math.cos(de2) * Math.sin(de1) * Math.cos(ra2 - ra1)
    );
  }

  // Рефракция (угл. минуты) по истинной высоте, формула Сэмундссона с поправкой на давление и температуру.
  function refractionArcmin(hTrueDeg, pressureHpa, tempC) {
    const h = Math.max(hTrueDeg, -1.9);
    const R = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * DEG);
    return Math.max(0, R) * (pressureHpa / 1010) * (283 / (273 + tempC));
  }

  // Полное состояние Луны на момент utcMs для места lat/lon.
  // weather: {pressure, temp} используются для рефракции.
  function moonState(utcMs, lat, lon, weather) {
    const p = (weather && weather.pressure) || 1013;
    const T = (weather && Number.isFinite(weather.temp)) ? weather.temp : 10;
    const t = A.MakeTime(new Date(utcMs));
    const obs = new A.Observer(lat, lon, 0);

    const meq = A.Equator(A.Body.Moon, t, obs, true, true);      // топоцентрические, на дату
    const seq = A.Equator(A.Body.Sun, t, obs, true, true);
    const meqJ = A.Equator(A.Body.Moon, t, obs, false, true);    // J2000, для оси вращения
    const mh = A.Horizon(t, obs, meq.ra, meq.dec, null);         // без рефракции, считаем сами
    const sh = A.Horizon(t, obs, seq.ra, seq.dec, 'normal');
    const ill = A.Illumination(A.Body.Moon, t);
    const lib = A.Libration(t);
    const axis = A.RotationAxis(A.Body.Moon, t);

    const raM = meq.ra * 15 * DEG, deM = meq.dec * DEG;
    const raS = seq.ra * 15 * DEG, deS = seq.dec * DEG;

    // Угол яркого края (откуда светит Солнце), от севера через восток
    const chi = positionAngle(raM, deM, raS, deS);
    // Параллактический угол: где зенит относительно севера
    const lst = (A.SiderealTime(t) + lon / 15) * 15 * DEG;
    const H = lst - raM;
    const phi = lat * DEG;
    const q = Math.atan2(Math.sin(H), Math.tan(phi) * Math.cos(deM) - Math.sin(deM) * Math.cos(H));
    // Позиционный угол северного полюса Луны
    const Pax = positionAngle(meqJ.ra * 15 * DEG, meqJ.dec * DEG, axis.ra * 15 * DEG, axis.dec * DEG);

    const distKm = meq.dist * A.KM_PER_AU;
    const semi = Math.asin(MOON_R_KM / distKm) / DEG;           // полудиаметр, градусы
    const hTrue = mh.altitude;
    const refr = refractionArcmin(hTrue, p, T) / 60;
    const hApp = hTrue + refr;

    // Сплющивание: нижний край поднимается рефракцией сильнее верхнего
    let squash = 1;
    if (hTrue > -1.5) {
      const top = semi + refractionArcmin(hTrue + semi, p, T) / 60;
      const bot = -semi + refractionArcmin(hTrue - semi, p, T) / 60;
      squash = Math.min(1, Math.max(0.6, (top - bot) / (2 * semi)));
    }

    return {
      utcMs,
      altitude: hApp, altitudeTrue: hTrue, azimuth: mh.azimuth,
      sunAltitude: sh.altitude,
      phaseAngle: ill.phase_angle,           // 0 = полнолуние, 180 = новолуние
      illum: ill.phase_fraction,             // доля освещённого диска
      eclipticPhase: A.MoonPhase(t),         // 0 новолуние, 90 1-я четверть, 180 полнолуние
      brightLimbFromZenith: chi - q,         // рад, против часовой от «вверх»
      northFromZenith: Pax - q,
      libLat: lib.elat, libLon: lib.elon,
      distKm, semiDeg: semi, diamArcmin: semi * 120,
      squash, refractionArcmin: refr * 60
    };
  }

  // Только высоты Луны и Солнца — быстрее, для графиков и поиска лучшего момента.
  function altitudes(utcMs, lat, lon) {
    const t = A.MakeTime(new Date(utcMs));
    const obs = new A.Observer(lat, lon, 0);
    const m = A.Equator(A.Body.Moon, t, obs, true, true);
    const s = A.Equator(A.Body.Sun, t, obs, true, true);
    return {
      moon: A.Horizon(t, obs, m.ra, m.dec, 'normal').altitude,
      sun: A.Horizon(t, obs, s.ra, s.dec, 'normal').altitude
    };
  }

  // Восход, кульминация, заход Луны в интервале [startMs, endMs)
  function riseSet(startMs, endMs, lat, lon) {
    const obs = new A.Observer(lat, lon, 0);
    const t0 = A.MakeTime(new Date(startMs));
    const days = (endMs - startMs) / 86400000;
    const pick = (r) => (r && r.date.getTime() < endMs) ? r.date.getTime() : null;
    let rise = null, set = null, transit = null;
    try { rise = pick(A.SearchRiseSet(A.Body.Moon, obs, +1, t0, days)); } catch (e) {}
    try { set = pick(A.SearchRiseSet(A.Body.Moon, obs, -1, t0, days)); } catch (e) {}
    try {
      const tr = A.SearchHourAngle(A.Body.Moon, obs, 0, t0);
      if (tr && tr.time.date.getTime() < endMs) transit = tr.time.date.getTime();
    } catch (e) {}
    return { rise, set, transit };
  }

  // Лучший момент ночи для дня: максимальная высота Луны при тёмном небе (Солнце ниже −6°).
  // Окно — с 12:00 этого дня до 12:00 следующего (местного).
  function bestMoment(noonUtcMs, lat, lon) {
    let best = null, bestAny = null;
    for (let k = 0; k <= 48; k++) {
      const ms = noonUtcMs + k * 30 * 60000;
      const a = altitudes(ms, lat, lon);
      if (!bestAny || a.moon > bestAny.alt) bestAny = { ms, alt: a.moon };
      if (a.sun < -6 && a.moon > 0 && (!best || a.moon > best.alt)) best = { ms, alt: a.moon };
    }
    if (best) return { ms: best.ms, dark: true };
    return { ms: bestAny.ms, dark: false };
  }

  function compass(az) {
    const n = ['С', 'ССВ', 'СВ', 'ВСВ', 'В', 'ВЮВ', 'ЮВ', 'ЮЮВ', 'Ю', 'ЮЮЗ', 'ЮЗ', 'ЗЮЗ', 'З', 'ЗСЗ', 'СЗ', 'ССЗ'];
    return n[Math.round(az / 22.5) % 16];
  }

  function phaseName(ph) { // ph — эклиптическая фаза 0..360
    if (ph < 6 || ph >= 354) return 'Новолуние';
    if (ph < 84) return 'Растущий серп';
    if (ph < 96) return 'Первая четверть';
    if (ph < 174) return 'Растущая Луна';
    if (ph < 186) return 'Полнолуние';
    if (ph < 264) return 'Убывающая Луна';
    if (ph < 276) return 'Последняя четверть';
    return 'Убывающий серп';
  }

  MT.astro = { moonState, altitudes, riseSet, bestMoment, compass, phaseName, refractionArcmin };
})();
