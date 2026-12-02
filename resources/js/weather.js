// Погода и вероятности.
// Ближайшие ~15 дней — ансамблевый прогноз Open-Meteo (десятки вариантов модели).
// Дальше — климатическая статистика по архиву за 10 лет. Прошлые даты — архив фактической погоды.
(function () {
  const HOUR = 3600000, DAY = 86400000;
  const VARS = ['cloud_cover', 'relative_humidity_2m', 'temperature_2m', 'surface_pressure'];
  const KEYS = { cloud_cover: 'cc', relative_humidity_2m: 'rh', temperature_2m: 't', surface_pressure: 'p' };
  const MODELS = [['ecmwf_ifs025', 'ECMWF'], ['gfs_seamless', 'GFS'], ['icon_seamless', 'ICON']];
  const CLIMATE_YEARS = 10;

  let fetchJson = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  };

  const store = { key: null, ens: null, aq: null, climate: new Map(), archive: new Map(), pending: new Map(), status: 'idle' };

  function locKey(loc) { return loc.lat.toFixed(3) + ',' + loc.lon.toFixed(3); }
  function reset(loc) {
    const k = locKey(loc);
    if (store.key === k) return;
    store.key = k; store.ens = null; store.aq = null; store.climate.clear(); store.archive.clear(); store.pending.clear(); store.status = 'idle';
  }

  function parseHourly(json) {
    const h = json.hourly; if (!h || !h.time) return null;
    const times = h.time.map(s => s * 1000);
    const members = new Map();
    for (const name of Object.keys(h)) {
      if (name === 'time') continue;
      const m = name.match(/^(cloud_cover|relative_humidity_2m|temperature_2m|surface_pressure)(?:_member(\d+))?$/);
      if (!m) continue;
      const id = m[2] ? +m[2] : 0;
      if (!members.has(id)) members.set(id, {});
      members.get(id)[KEYS[m[1]]] = h[name];
    }
    const list = [...members.values()].filter(x => x.cc);
    return { times, t0: times[0], members: list };
  }

  async function once(key, fn) {
    if (store.pending.has(key)) return store.pending.get(key);
    const p = fn().finally(() => store.pending.delete(key));
    store.pending.set(key, p);
    return p;
  }

  async function loadForecast(loc) {
    if (store.ens) return store.ens;
    return once('ens', async () => {
      let lastErr;
      for (const [model, label] of MODELS) {
        try {
          const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${loc.lat}&longitude=${loc.lon}` +
            `&hourly=${VARS.join(',')}&models=${model}&forecast_days=16&past_days=7&timezone=GMT&timeformat=unixtime`;
          const d = parseHourly(await fetchJson(url));
          if (d && d.members.length > 1) { d.label = label; store.ens = d; break; }
        } catch (e) { lastErr = e; }
      }
      try {
        const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}` +
          `&hourly=aerosol_optical_depth&forecast_days=5&past_days=7&timezone=GMT&timeformat=unixtime`;
        const j = await fetchJson(url);
        store.aq = { times: j.hourly.time.map(s => s * 1000), aod: j.hourly.aerosol_optical_depth };
      } catch (e) { /* аэрозоли не обязательны */ }
      if (!store.ens) { store.status = 'offline'; throw lastErr || new Error('нет данных'); }
      store.status = 'ok';
      return store.ens;
    });
  }

  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }

  // Архив за окно [startMs, endMs] для одного года
  async function loadArchive(loc, startMs, endMs) {
    const k = iso(startMs) + '_' + iso(endMs);
    if (store.archive.has(k)) return store.archive.get(k);
    return once('a' + k, async () => {
      const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${loc.lat}&longitude=${loc.lon}` +
        `&start_date=${iso(startMs)}&end_date=${iso(endMs)}&hourly=${VARS.join(',')}&timezone=GMT&timeformat=unixtime`;
      const d = parseHourly(await fetchJson(url));
      store.archive.set(k, d);
      return d;
    });
  }

  // Климат для месяца (год/месяц) — загружаем 10 прошлых лет с запасом ±3 дня
  async function loadClimate(loc, y, m) {
    const k = y + '-' + m;
    if (store.climate.has(k)) return store.climate.get(k);
    return once('c' + k, async () => {
      const nowY = new Date().getUTCFullYear();
      const lastFull = Math.min(y, nowY) - 1;
      const years = [];
      for (let yy = lastFull; yy > lastFull - CLIMATE_YEARS; yy--) years.push(yy);
      const parts = await Promise.all(years.map(yy => {
        const s = Date.UTC(yy, m, 1) - 3 * DAY, e = Date.UTC(yy, m + 1, 0) + 3 * DAY;
        return loadArchive(loc, s, e).catch(() => null);
      }));
      const res = { years: years.filter((_, i) => parts[i]), data: parts.filter(Boolean) };
      store.climate.set(k, res);
      return res;
    });
  }

  function idx(d, ms) {
    const i = Math.round((ms - d.t0) / HOUR);
    return (i >= 0 && i < d.times.length) ? i : -1;
  }
  function aodAt(ms) {
    if (!store.aq) return undefined;
    const i = Math.round((ms - store.aq.times[0]) / HOUR);
    const v = store.aq.aod[i];
    return Number.isFinite(v) ? v : undefined;
  }
  function memberSample(mem, i) {
    const s = { cc: mem.cc[i], rh: mem.rh ? mem.rh[i] : undefined, t: mem.t ? mem.t[i] : undefined, p: mem.p ? mem.p[i] : undefined };
    return Number.isFinite(s.cc) ? s : null;
  }

  // Синхронно: какие данные есть для момента ms. Возвращает {source, label, samples[]} или source:'none'.
  function samplesAt(ms, nowMs) {
    const ens = store.ens;
    if (ens) {
      const i = idx(ens, ms);
      if (i >= 0) {
        const samples = ens.members.map(m => memberSample(m, i)).filter(Boolean);
        if (samples.length) {
          const a = aodAt(ms);
          if (a !== undefined) {
            const meanRh = samples.reduce((s, x) => s + (x.rh || 55), 0) / samples.length;
            const hy = rh => Math.pow((1 - Math.min(Math.max(rh / 100, 0), 0.95)) / 0.5, -0.6);
            for (const s of samples) s.aod = a * hy(s.rh || 55) / hy(meanRh);
          }
          return { source: 'forecast', meta: { model: ens.label, n: samples.length }, samples };
        }
      }
    }
    const d = new Date(ms);
    if (ms < nowMs - 6 * DAY) {
      // Прошлое: фактическая погода из архива
      for (const a of store.archive.values()) {
        if (!a) continue;
        const i = idx(a, ms);
        if (i >= 0) {
          const s = memberSample(a.members[0], i);
          if (s) return { source: 'archive', meta: {}, samples: [s] };
        }
      }
    }
    for (const c of store.climate.values()) {
      if (!c || !c.data.length) continue;
      const samples = [];
      c.data.forEach((a, k) => {
        const yy = c.years[k];
        for (let off = -3; off <= 3; off++) {
          const t = Date.UTC(yy, d.getUTCMonth(), d.getUTCDate(), d.getUTCHours()) + off * DAY;
          const i = idx(a, t);
          if (i >= 0) { const s = memberSample(a.members[0], i); if (s) samples.push(s); }
        }
      });
      if (samples.length) return { source: 'climate', meta: { years: c.data.length, n: samples.length }, samples };
    }
    return { source: 'none', meta: {}, samples: [] };
  }

  // Убедиться, что для месяца загружено всё нужное (асинхронно)
  async function ensureMonth(loc, y, m, nowMs) {
    reset(loc);
    const tasks = [];
    tasks.push(loadForecast(loc).catch(() => null));
    const monthStart = Date.UTC(y, m, 1), monthEnd = Date.UTC(y, m + 1, 1);
    if (monthEnd > nowMs + 14 * DAY || monthStart < nowMs - 6 * DAY) tasks.push(loadClimate(loc, y, m).catch(() => null));
    if (monthStart < nowMs - 6 * DAY) {
      const e = Math.min(monthEnd + 2 * DAY, nowMs - 5 * DAY);
      tasks.push(loadArchive(loc, monthStart - 2 * DAY, e).catch(() => null));
    }
    await Promise.all(tasks);
  }

  // Вероятности для момента: шанс увидеть Луну и уверенность в цвете
  function visibleWeight(cc) { return Math.min(1, Math.max(0, (85 - cc) / 70)); }

  function evaluate(ms, altDeg, nowMs) {
    const w = samplesAt(ms, nowMs);
    if (!w.samples.length) return { ...w, pVisible: null, colorConf: null, median: null, color: MT.color.moonColor(altDeg, {}) };
    const S = w.samples;
    const up = altDeg > -0.3;
    const pVisible = up ? S.reduce((s, x) => s + visibleWeight(x.cc), 0) / S.length : 0;
    const colors = S.map(s => MT.color.moonColor(altDeg, s));
    // медианный образец по хроме
    const order = colors.map((c, i) => [c.chroma[1], i]).sort((a, b) => a[0] - b[0]);
    const mi = order[Math.floor(order.length / 2)][1];
    const ref = colors[mi];
    const thr = 0.04;
    const colorConf = colors.filter(c => MT.color.chromaDist(c, ref) < thr).length / colors.length;
    const med = key => { const v = S.map(s => s[key]).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
    const q = (key, f) => { const v = S.map(s => s[key]).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * f))] : null; };
    return {
      ...w, pVisible, colorConf, color: ref,
      median: { cc: med('cc'), rh: med('rh'), t: med('t'), p: med('p'), aod: ref.aod, ccLo: q('cc', 0.1), ccHi: q('cc', 0.9) }
    };
  }

  function setFetcher(fn) { fetchJson = fn; }
  function status() { return store.status; }

  MT.weather = { ensureMonth, evaluate, samplesAt, setFetcher, status, reset };
})();
