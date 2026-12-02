// Работа с часовыми поясами выбранного места (IANA, например "Asia/Tbilisi").
(function () {
  const cache = new Map();
  function dtf(tz) {
    if (!cache.has(tz)) {
      cache.set(tz, new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
      }));
    }
    return cache.get(tz);
  }
  const WD = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

  function parts(tz, ms) {
    const p = {};
    for (const x of dtf(tz).formatToParts(new Date(ms))) p[x.type] = x.value;
    return {
      y: +p.year, m: +p.month - 1, d: +p.day,
      minutes: +p.hour * 60 + +p.minute, sec: +p.second, wd: WD[p.weekday]
    };
  }
  function offsetMin(tz, ms) {
    const p = parts(tz, ms);
    const asUtc = Date.UTC(p.y, p.m, p.d, 0, p.minutes, p.sec);
    return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  }
  // Местное время места -> UTC (мс)
  function localToUtc(tz, y, m, d, minutes) {
    const guess = Date.UTC(y, m, d, 0, minutes);
    const off = offsetMin(tz, guess);
    let utc = guess - off * 60000;
    const off2 = offsetMin(tz, utc);
    if (off2 !== off) utc = guess - off2 * 60000;
    return utc;
  }
  function fmtHM(tz, ms) {
    const p = parts(tz, ms);
    const h = Math.floor(p.minutes / 60), mi = p.minutes % 60;
    return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
  }
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }
  function sameDay(a, b) { return a.y === b.y && a.m === b.m && a.d === b.d; }

  window.MT = window.MT || {};
  MT.time = { parts, offsetMin, localToUtc, fmtHM, daysInMonth, sameDay };
})();
