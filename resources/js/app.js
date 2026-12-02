(function () {
  const $ = id => document.getElementById(id);
  const T = MT.time, AS = MT.astro, I = MT.i18n, t = MT.i18n.t;
  const BASE_R = 0.5;          // радиус диска при среднем размере Луны (31.1′)
  const MEAN_ARCMIN = 31.1;
  const DEFAULT_LOC = { name: 'Тбилиси', country: 'Грузия', lat: 41.6941, lon: 44.8337, tz: 'Asia/Tbilisi' };

  // В Electron на Mac своя полоса заголовка с кнопками окна слева; в лёгкой версии заголовок системный
  const isElectron = /Electron/.test(navigator.userAgent);
  if (isElectron && /Mac/.test(navigator.platform || navigator.userAgent)) document.documentElement.classList.add('is-mac');
  if (!isElectron) document.documentElement.classList.add('native-bar');

  let nowOverride = null;
  const now = () => nowOverride ?? Date.now();

  function loadLoc() {
    try { const s = JSON.parse(localStorage.getItem('mt.loc')); if (s && Number.isFinite(s.lat) && s.tz) return s; } catch (e) {}
    return DEFAULT_LOC;
  }
  function saveLoc(l) { try { localStorage.setItem('mt.loc', JSON.stringify(l)); } catch (e) {} }

  const state = { loc: loadLoc(), sel: null, minutes: 0, view: null };

  function initDate() {
    const p = T.parts(state.loc.tz, now());
    state.sel = { y: p.y, m: p.m, d: p.d };
    state.minutes = Math.round(p.minutes / 5) * 5;
    state.view = { y: p.y, m: p.m };
  }

  // ---------- вычисления ----------
  // Иллюзия Луны: у горизонта она кажется крупнее
  function eyeFactor(alt) { return alt < 0 ? 1.7 : 1 + 0.7 * Math.exp(-alt / 12); }

  function evaluateAt(utc) {
    const { lat, lon } = state.loc;
    const approx = AS.altitudes(utc, lat, lon).moon;
    const ev0 = MT.weather.evaluate(utc, approx, now());
    const m = ev0.median || {};
    const st = AS.moonState(utc, lat, lon, { pressure: m.p, temp: m.t });
    return { st, ev: MT.weather.evaluate(utc, st.altitude, now()) };
  }

  function sourceLabel(ev) {
    const m = ev.meta || {};
    if (ev.source === 'forecast') return t('srcForecast')(m.model, m.n);
    if (ev.source === 'climate') return t('srcClimate')(m.years, m.n);
    if (ev.source === 'archive') return t('srcArchive');
    return t('srcNone');
  }
  const pct = x => x == null ? '—' : Math.round(x * 100) + '%';
  const fmtMs = ms => I.fmtTime(T.parts(state.loc.tz, ms).minutes);

  // ---------- главная Луна ----------
  const moonCanvas = $('moon');
  // Масштаб интерфейса под размер окна (базовый макет 900×620)
  let uiScale = 1;
  function fit() {
    uiScale = Math.max(0.6, Math.min(window.innerWidth / 900, window.innerHeight / 620));
    document.getElementById('root').style.setProperty('--k', uiScale.toFixed(4));
  }
  function sizeCanvas(c, cssPx) {
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * uiScale);
    const px = Math.round(cssPx * dpr);
    if (c.width !== px) { c.width = px; c.height = px; }
  }
  const selUtc = () => T.localToUtc(state.loc.tz, state.sel.y, state.sel.m, state.sel.d, state.minutes);

  function renderMain() {
    const { st, ev } = evaluateAt(selUtc());
    const below = st.altitude < -st.semiDeg;
    const k = eyeFactor(st.altitude);
    sizeCanvas(moonCanvas, 220);
    MT.render.draw(moonCanvas, {
      state: st, color: ev.color, radiusFrac: BASE_R * (st.diamArcmin / MEAN_ARCMIN) * k,
      squash: st.squash, below, glow: true, fade: below ? 0.55 : 1
    });
    $('belowNote').hidden = !below;
    $('phaseName').textContent = I.phaseName(st.eclipticPhase);
    $('illum').textContent = Math.round(st.illum * 100) + '%';
    const rows = [
      [t('alt'), st.altitude.toFixed(1) + '°'],
      [t('dir'), `${I.compass(st.azimuth)} ${Math.round(st.azimuth)}°`],
      [t('dist'), I.fmtDist(st.distKm)],
      [t('diam'), st.diamArcmin.toFixed(1) + '′']
    ];
    if (!below) {
      if (st.squash < 0.995) rows.push([t('squash'), Math.round((1 - st.squash) * 100) + '%']);
      rows.push([t('looks'), '×' + k.toFixed(2)]);
    }
    $('facts').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd class="num">${r[1]}</dd>`).join('');
    renderWeather(ev, below);
  }

  function renderWeather(ev, below) {
    $('wSource').textContent = sourceLabel(ev);
    const m = ev.median;
    if (below) { $('wVis').textContent = t('below'); $('wVisBar').style.width = '0%'; }
    else {
      $('wVis').textContent = ev.pVisible == null ? t('noData') : pct(ev.pVisible);
      $('wVisBar').style.width = ev.pVisible == null ? '0%' : (ev.pVisible * 100) + '%';
    }
    const c = ev.color;
    $('wSwatch').style.background = `rgb(${c.rgb.map(v => Math.round(v * 255 * (0.35 + 0.65 * c.bright))).join(',')})`;
    $('wColor').textContent = t('colors')[MT.color.colorName(c)];
    $('wConf').textContent = ev.colorConf == null ? '' : pct(ev.colorConf);
    $('wConfBar').style.width = ev.colorConf == null ? '0%' : (ev.colorConf * 100) + '%';
    const has = v => m && v != null;
    $('wCc').textContent = has(m && m.cc) ? (ev.samples.length > 1 ? `${Math.round(m.cc)}% (${Math.round(m.ccLo)}–${Math.round(m.ccHi)})` : Math.round(m.cc) + '%') : '—';
    $('wRh').textContent = has(m && m.rh) ? Math.round(m.rh) + '%' : '—';
    $('wT').textContent = has(m && m.t) ? I.fmtTemp(m.t) : '—';
    $('wP').textContent = has(m && m.p) ? Math.round(m.p) + ' ' + t('hpa') : '—';
    $('wAod').textContent = c.aod.toFixed(2) + (ev.source === 'none' ? '*' : '');
    $('wX').textContent = below ? '—' : '×' + c.airmass.toFixed(1);
  }

  // ---------- шкала времени ----------
  const graph = $('graph');
  let dayCurve = null;

  function computeDay() {
    const { lat, lon, tz } = state.loc;
    const key = [lat, lon, state.sel.y, state.sel.m, state.sel.d].join('|');
    if (dayCurve && dayCurve.key === key) return dayCurve;
    const pts = [];
    for (let mi = 0; mi <= 1440; mi += 10) {
      const a = AS.altitudes(T.localToUtc(tz, state.sel.y, state.sel.m, state.sel.d, mi), lat, lon);
      pts.push({ min: mi, moon: a.moon, sun: a.sun });
    }
    const s = T.localToUtc(tz, state.sel.y, state.sel.m, state.sel.d, 0);
    const e = T.localToUtc(tz, state.sel.y, state.sel.m, state.sel.d, 1440);
    dayCurve = { key, pts, rs: AS.riseSet(s, e, lat, lon) };
    return dayCurve;
  }

  function renderGraph() {
    const dc = computeDay();
    const rect = graph.getBoundingClientRect();      // уже с учётом масштаба
    const sdpr = Math.min(3, window.devicePixelRatio || 1);
    graph.width = Math.round(rect.width * sdpr); graph.height = Math.round(rect.height * sdpr);
    const dpr = graph.height / 52;   // пикселей холста на 1 css-пиксель макета
    const ctx = graph.getContext('2d');
    const W = graph.width, H = graph.height;
    ctx.clearRect(0, 0, W, H);
    const x = mi => mi / 1440 * W;
    const top = 4 * dpr, bot = H - 2 * dpr;
    const peak = Math.max(...dc.pts.map(p => p.moon));
    const maxA = Math.max(25, peak + 6), minA = -Math.max(15, maxA * 0.45);
    const y = a => bot - (Math.max(minA, Math.min(maxA, a)) - minA) / (maxA - minA) * (bot - top);
    for (let i = 0; i < dc.pts.length - 1; i++) {
      const p = dc.pts[i];
      const a = p.sun < -12 ? 0.10 : p.sun < -6 ? 0.065 : p.sun < 0 ? 0.035 : 0;
      if (a) { const xa = Math.floor(x(p.min)), xb = Math.floor(x(p.min + 10)); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(xa, top, xb - xa, bot - top); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = dpr;
    ctx.setLineDash([3 * dpr, 4 * dpr]);
    ctx.beginPath(); ctx.moveTo(0, y(0)); ctx.lineTo(W, y(0)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = `${9 * dpr}px 'IBM Plex Sans', sans-serif`; ctx.textAlign = 'center';
    for (let h = 0; h <= 24; h += 3) {
      ctx.fillRect(x(h * 60) - dpr / 2, bot - 3 * dpr, dpr, 3 * dpr);
      if (h > 0 && h < 24) ctx.fillText(String(h).padStart(2, '0'), x(h * 60), bot - 5 * dpr);
    }
    ctx.lineWidth = 1.6 * dpr;
    for (let i = 0; i < dc.pts.length - 1; i++) {
      const a = dc.pts[i], b = dc.pts[i + 1];
      ctx.strokeStyle = (a.moon > 0 || b.moon > 0) ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.25)';
      ctx.beginPath(); ctx.moveTo(x(a.min), y(a.moon)); ctx.lineTo(x(b.min), y(b.moon)); ctx.stroke();
    }
    const cur = AS.altitudes(selUtc(), state.loc.lat, state.loc.lon).moon;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x(state.minutes), y(cur), 4 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x(state.minutes), y(cur), 1.8 * dpr, 0, Math.PI * 2); ctx.fill();

    const marks = [];
    const add = (ms, label) => { if (ms != null) marks.push({ min: T.parts(state.loc.tz, ms).minutes, text: `${label} ${fmtMs(ms)}` }); };
    add(dc.rs.rise, t('rise')); add(dc.rs.transit, t('transit')); add(dc.rs.set, t('set'));
    marks.sort((a, b) => a.min - b.min);
    $('marks').innerHTML = marks.map(mk => `<span style="left:${Math.min(92, Math.max(7, mk.min / 1440 * 100))}%">${mk.text}</span>`).join('')
      || `<span style="left:50%">${t('noRiseSet')}</span>`;
  }

  function renderTimeLabels() {
    const s = state.sel;
    const wd = (new Date(Date.UTC(s.y, s.m, s.d)).getUTCDay() + 6) % 7;
    $('dateLabel').textContent = t('dateLong')(s.d, t('monthsGen')[s.m], s.y, t('wdLong')[wd]);
    $('timeLabel').textContent = I.fmtTime(state.minutes);
    $('slider').value = state.minutes;
  }

  // ---------- календарь ----------
  let monthCache = { key: null, days: [] };
  function computeMonth() {
    const { lat, lon, tz } = state.loc;
    const { y, m } = state.view;
    const key = [lat, lon, y, m].join('|');
    if (monthCache.key === key) return monthCache.days;
    const days = [];
    for (let d = 1; d <= T.daysInMonth(y, m); d++) {
      const b = AS.bestMoment(T.localToUtc(tz, y, m, d, 12 * 60), lat, lon);
      days.push({ d, best: b.ms, dark: b.dark });
    }
    monthCache = { key, days };
    return days;
  }

  function renderCalendar() {
    const { y, m } = state.view;
    $('calYear').textContent = y;
    $('calMonth').textContent = t('months')[m];
    $('calWd').innerHTML = t('wdShort').map(w => `<span>${w}</span>`).join('');
    const days = computeMonth();
    const grid = $('calGrid');
    grid.innerHTML = '';
    const firstWd = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    for (let i = 0; i < firstWd; i++) { const e = document.createElement('div'); e.className = 'day empty'; grid.appendChild(e); }
    const today = T.parts(state.loc.tz, now());
    for (const day of days) {
      const el = document.createElement('button');
      el.className = 'day';
      if (state.sel.y === y && state.sel.m === m && state.sel.d === day.d) el.classList.add('sel');
      if (today.y === y && today.m === m && today.d === day.d) el.classList.add('today');
      const { st, ev } = evaluateAt(day.best);
      const cv = document.createElement('canvas');
      sizeCanvas(cv, 26);
      const vis = ev.pVisible == null ? 1 : ev.pVisible;
      MT.render.draw(cv, { state: st, color: ev.color, radiusFrac: 0.92 * st.diamArcmin / 33.5, squash: 1, below: false, glow: false, small: true, fade: 0.28 + 0.72 * vis });
      const pc = document.createElement('span');
      pc.className = 'pc num' + (ev.source === 'climate' ? ' clim' : '');
      pc.textContent = ev.colorConf == null ? '—' : (ev.source === 'climate' ? '≈' : '') + Math.round(ev.colorConf * 100) + '%';
      el.title = `${t('dayMonth')(day.d, t('monthsGen')[m])}, ${t('tipBest')} ${fmtMs(day.best)}` + (day.dark ? '' : ' ' + t('tipDay')) +
        `\n${t('tipIllum')} ${Math.round(st.illum * 100)}%` +
        (ev.pVisible == null ? '' : `\n${t('tipChance')} ${pct(ev.pVisible)}, ${t('tipConf')} ${pct(ev.colorConf)}`) +
        `\n${sourceLabel(ev)}`;
      el.innerHTML = `<span class="dn num">${day.d}</span>`;
      el.appendChild(cv); el.appendChild(pc);
      el.addEventListener('click', () => {
        state.sel = { y, m, d: day.d };
        dayCurve = null;
        refreshWeather(); renderSelection(); renderCalendar();
      });
      grid.appendChild(el);
    }
  }

  // ---------- общее обновление ----------
  function renderSelection() { renderTimeLabels(); renderGraph(); renderMain(); }
  let rafPending = false;
  function scheduleMain() {
    if (rafPending) return; rafPending = true;
    requestAnimationFrame(() => { rafPending = false; renderSelection(); });
  }
  let loadToken = 0;
  function refreshWeather() {
    const tok = ++loadToken;
    const jobs = [MT.weather.ensureMonth(state.loc, state.view.y, state.view.m, now())];
    if (state.sel.y !== state.view.y || state.sel.m !== state.view.m) jobs.push(MT.weather.ensureMonth(state.loc, state.sel.y, state.sel.m, now()));
    return Promise.all(jobs).then(() => { if (tok === loadToken) { renderMain(); renderCalendar(); } });
  }
  function renderAll() { renderSelection(); renderCalendar(); }

  // ---------- статичные тексты и настройки ----------
  function applyTexts() {
    document.documentElement.lang = I.get().lang;
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    $('locInput').placeholder = t('searchPh');
    $('setBtn').setAttribute('aria-label', t('settings'));
    document.querySelectorAll('.seg-group').forEach(g => {
      const v = I.get()[g.dataset.key];
      g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    });
    document.querySelector('[data-key="time"] [data-v="24"]').textContent = t('h24');
    document.querySelector('[data-key="time"] [data-v="12"]').textContent = t('h12');
    $('abVersion').textContent = MT.version.number;
    const [vy, vm, vd] = MT.version.date.split('-').map(Number);
    $('abDate').textContent = t('dateShort')(vd, vm - 1, vy);
    $('abAuthor').textContent = MT.version.author;
  }

  const setPop = $('setPop'), setBtn = $('setBtn');
  function toggleSettings(open) {
    setPop.hidden = !open;
    setBtn.setAttribute('aria-expanded', String(open));
  }
  setBtn.addEventListener('click', () => toggleSettings(setPop.hidden));
  $('setClose').addEventListener('click', () => toggleSettings(false));
  document.querySelectorAll('.seg-group button').forEach(b => b.addEventListener('click', () => {
    I.set(b.parentElement.dataset.key, b.dataset.v);
    applyTexts(); renderAll();
  }));

  // ---------- управление ----------
  $('slider').addEventListener('input', e => { state.minutes = +e.target.value; scheduleMain(); });
  $('nowBtn').addEventListener('click', () => { initDate(); dayCurve = null; renderAll(); refreshWeather(); });
  $('bestBtn').addEventListener('click', () => {
    const b = AS.bestMoment(T.localToUtc(state.loc.tz, state.sel.y, state.sel.m, state.sel.d, 12 * 60), state.loc.lat, state.loc.lon);
    const p = T.parts(state.loc.tz, b.ms);
    state.sel = { y: p.y, m: p.m, d: p.d };
    state.minutes = Math.round(p.minutes / 5) * 5;
    dayCurve = null; renderSelection(); renderCalendar();
  });
  $('prevM').addEventListener('click', () => shiftMonth(-1));
  $('nextM').addEventListener('click', () => shiftMonth(1));
  function shiftMonth(k) {
    let { y, m } = state.view; m += k;
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    state.view = { y, m };
    renderCalendar(); refreshWeather();
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { toggleSettings(false); $('locPop').hidden = true; }
    if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    if (e.key === 'PageUp') shiftMonth(-1);
    if (e.key === 'PageDown') shiftMonth(1);
  });

  // ---------- выбор места ----------
  const pop = $('locPop'), input = $('locInput'), list = $('locList'), hint = $('locHint');
  let results = [], active = -1, searchTok = 0, debounce = null;
  function setLocLabel() { $('locName').textContent = state.loc.name + (state.loc.country ? ', ' + state.loc.country : ''); }
  $('locBtn').addEventListener('click', () => {
    pop.hidden = !pop.hidden;
    if (!pop.hidden) { input.value = ''; results = []; list.innerHTML = ''; hint.hidden = false; hint.textContent = t('hintType'); input.focus(); }
  });
  document.addEventListener('mousedown', e => {
    if (!pop.hidden && !e.target.closest('.loc-wrap')) pop.hidden = true;
    if (!setPop.hidden && !e.target.closest('#setPop') && !e.target.closest('#setBtn')) toggleSettings(false);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { active = Math.min(results.length - 1, active + 1); drawList(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); drawList(); e.preventDefault(); }
    if (e.key === 'Enter' && results[active]) choose(results[active]);
  });
  input.addEventListener('input', () => {
    clearTimeout(debounce);
    const q = input.value.trim();
    if (q.length < 2) { results = []; drawList(); hint.hidden = false; hint.textContent = t('hintType'); return; }
    debounce = setTimeout(() => search(q), 250);
  });
  async function search(q) {
    const tok = ++searchTok;
    hint.hidden = false; hint.textContent = t('hintSearching');
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=7&language=${t('geoLang')}&format=json`);
      const j = await r.json();
      if (tok !== searchTok) return;
      results = (j.results || []).filter(x => x.timezone).map(x => ({
        name: x.name, country: x.country || '', region: x.admin1 || '', lat: x.latitude, lon: x.longitude, tz: x.timezone
      }));
      active = results.length ? 0 : -1;
      drawList();
      hint.hidden = results.length > 0; hint.textContent = t('hintNone');
    } catch (e) {
      if (tok !== searchTok) return;
      results = []; drawList(); hint.hidden = false; hint.textContent = t('hintOffline');
    }
  }
  function drawList() {
    list.innerHTML = '';
    results.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === active) li.className = 'active';
      li.innerHTML = '<span></span><small></small>';
      li.firstChild.textContent = r.name;
      li.lastChild.textContent = [r.region, r.country].filter(Boolean).join(', ');
      li.addEventListener('click', () => choose(r));
      list.appendChild(li);
    });
  }
  function choose(r) {
    state.loc = { name: r.name, country: r.country, lat: r.lat, lon: r.lon, tz: r.tz };
    saveLoc(state.loc);
    pop.hidden = true;
    setLocLabel();
    MT.weather.reset(state.loc);
    dayCurve = null; monthCache.key = null;
    renderAll(); refreshWeather();
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    fit(); scheduleMain();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderCalendar, 150);   // мини-луны перерисовываем в новом разрешении
  });

  // ---------- лицензии ----------
  function renderLicenses() {
    const lang = I.get().lang;
    $('licList').innerHTML = '';
    for (const it of MT.licenses) {
      const d = document.createElement('details');
      d.className = 'lic-item';
      d.innerHTML = '<summary><span class="lic-name"></span><span class="lic-kind"></span><span class="lic-what"></span><span class="lic-url"></span></summary><pre class="lic-text"></pre>';
      d.querySelector('.lic-name').textContent = it.name;
      d.querySelector('.lic-kind').textContent = it.license;
      d.querySelector('.lic-what').textContent = it.what[lang] || it.what.en;
      d.querySelector('.lic-url').textContent = it.url;
      d.querySelector('.lic-text').textContent = it.text;
      $('licList').appendChild(d);
    }
  }
  function showLicenses(on) {
    $('setMain').hidden = on; $('setLic').hidden = !on;
    if (on) renderLicenses();
  }
  $('licBtn').addEventListener('click', () => showLicenses(true));
  $('licBack').addEventListener('click', () => showLicenses(false));
  $('licClose').addEventListener('click', () => { showLicenses(false); toggleSettings(false); });

  // ---------- запуск ----------
  fit();
  applyTexts();
  setLocLabel();
  initDate();
  renderAll();
  refreshWeather().finally(() => { window.__mtReady = true; });

  // Отладочный доступ (для скриншотов)
  window.__mt = {
    set(p) {
      if (p.now != null) nowOverride = p.now;
      if (p.loc) { state.loc = p.loc; setLocLabel(); MT.weather.reset(state.loc); }
      if (p.sel) state.sel = p.sel;
      if (p.view) state.view = p.view;
      if (p.minutes != null) state.minutes = p.minutes;
      if (p.settings) { for (const k in p.settings) I.set(k, p.settings[k]); applyTexts(); }
      dayCurve = null; monthCache.key = null;
      renderAll();
      window.__mtReady = false;
      return refreshWeather().finally(() => { window.__mtReady = true; });
    },
    openSearch(q, items) { $('locBtn').click(); input.value = q; results = items; active = 0; drawList(); hint.hidden = true; },
    openSettings() { toggleSettings(true); },
    openLicenses() { toggleSettings(true); showLicenses(true); const d = document.querySelector('.lic-item'); if (d) d.open = true; },
    closeAll() { showLicenses(false); toggleSettings(false); pop.hidden = true; }
  };
})();
