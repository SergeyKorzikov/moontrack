// Версия, настройки и переводы интерфейса.
(function () {
  MT.version = { number: '0.4.0', date: '2026-10-20', author: 'Natsuki Tsukiyomi' };

  const DICT = {
    ru: {
      place: 'место', searchPh: 'Город или место', hintType: 'Начните вводить название', hintSearching: 'Ищу…',
      hintNone: 'Ничего не нашлось. Попробуйте другое написание.', hintOffline: 'Нет связи с сервисом поиска. Проверьте интернет.',
      below: 'под горизонтом', now: 'сейчас', best: 'лучший момент',
      weather: 'погода', chance: 'шанс увидеть', colorConf: 'цвет и уверенность', noData: 'нет данных',
      cloud: 'облачность', humidity: 'влажность', temp: 'температура', pressure: 'давление', haze: 'дымка', airmass: 'толща воздуха',
      alt: 'высота', dir: 'направление', dist: 'расстояние', diam: 'диаметр', squash: 'сплющена', looks: 'кажется больше',
      km: 'км', mi: 'миль', hpa: 'гПа', estimate: 'оценка',
      rise: '↑ восход', transit: '◦ выше всего', set: '↓ заход', noRiseSet: 'Луна не восходит и не заходит в этот день',
      legend1: 'Мини-луна — лучший момент ночи. Чем тусклее, тем меньше шанс увидеть.',
      legend2: 'Число — уверенность в цвете, ≈ — оценка по прошлым 10 годам.',
      srcForecast: (m, n) => `Прогноз ${m} · Open-Meteo · ${n} вар.`, srcClimate: (y, n) => `Климат ${y} лет · Open-Meteo · ${n} набл.`,
      srcArchive: 'Архив погоды · Open-Meteo', srcNone: 'Нет данных о погоде',
      licenses: 'Лицензии и источники', back: 'Назад', licNote: 'MoonTrack использует открытые данные и компоненты. Нажмите на пункт, чтобы прочитать лицензию.',
      tipBest: 'лучший момент', tipDay: '(на светлом небе)', tipIllum: 'Освещено', tipChance: 'Шанс увидеть', tipConf: 'уверенность в цвете',
      settings: 'Настройки', language: 'Язык', tempUnit: 'Температура', timeFmt: 'Время', distUnit: 'Расстояние',
      about: 'О приложении', version: 'Версия', built: 'Дата версии', author: 'Создатель', close: 'Закрыть',
      months: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
      monthsGen: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
      wdShort: ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'],
      wdLong: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'],
      dateLong: (d, m, y, wd) => `${d} ${m} ${y}, ${wd}`,
      dayMonth: (d, m) => `${d} ${m}`,
      dateShort: (d, mi, y) => `${d} ${['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][mi]} ${y}`,
      h24: '24 ч', h12: '12 ч', am: 'AM', pm: 'PM',
      phases: ['Новолуние', 'Растущий серп', 'Первая четверть', 'Растущая Луна', 'Полнолуние', 'Убывающая Луна', 'Последняя четверть', 'Убывающий серп'],
      colors: { white: 'белая', yellowish: 'желтоватая', yellow: 'жёлтая', orange: 'оранжевая', red: 'красная' },
      compass: ['С', 'ССВ', 'СВ', 'ВСВ', 'В', 'ВЮВ', 'ЮВ', 'ЮЮВ', 'Ю', 'ЮЮЗ', 'ЮЗ', 'ЗЮЗ', 'З', 'ЗСЗ', 'СЗ', 'ССЗ'],
      geoLang: 'ru'
    },
    en: {
      place: 'location', searchPh: 'City or place', hintType: 'Start typing a name', hintSearching: 'Searching…',
      hintNone: 'Nothing found. Try another spelling.', hintOffline: 'Can’t reach the search service. Check your connection.',
      below: 'below horizon', now: 'now', best: 'best moment',
      weather: 'weather', chance: 'chance to see', colorConf: 'colour and confidence', noData: 'no data',
      cloud: 'clouds', humidity: 'humidity', temp: 'temperature', pressure: 'pressure', haze: 'haze', airmass: 'air mass',
      alt: 'altitude', dir: 'direction', dist: 'distance', diam: 'diameter', squash: 'flattened', looks: 'looks larger',
      km: 'km', mi: 'mi', hpa: 'hPa', estimate: 'estimate',
      rise: '↑ rise', transit: '◦ highest', set: '↓ set', noRiseSet: 'The Moon neither rises nor sets this day',
      legend1: 'Mini Moons show the best moment of each night. Dimmer means less chance to see it.',
      legend2: 'Number: colour confidence. ≈ estimated from the past 10 years.',
      srcForecast: (m, n) => `${m} forecast · Open-Meteo · ${n} members`, srcClimate: (y, n) => `${y}-year climate · Open-Meteo · ${n} samples`,
      srcArchive: 'Weather archive · Open-Meteo', srcNone: 'No weather data',
      licenses: 'Licenses & sources', back: 'Back', licNote: 'MoonTrack is built on open data and components. Tap an item to read its license.',
      tipBest: 'best moment', tipDay: '(in daylight)', tipIllum: 'Illuminated', tipChance: 'Chance to see', tipConf: 'colour confidence',
      settings: 'Settings', language: 'Language', tempUnit: 'Temperature', timeFmt: 'Time', distUnit: 'Distance',
      about: 'About', version: 'Version', built: 'Version date', author: 'Created by', close: 'Close',
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      monthsGen: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      wdShort: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
      wdLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      dateLong: (d, m, y, wd) => `${wd}, ${d} ${m} ${y}`,
      dayMonth: (d, m) => `${d} ${m}`,
      dateShort: (d, mi, y) => `${d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][mi]} ${y}`,
      h24: '24 h', h12: '12 h', am: 'AM', pm: 'PM',
      phases: ['New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'],
      colors: { white: 'white', yellowish: 'pale yellow', yellow: 'yellow', orange: 'orange', red: 'red' },
      compass: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'],
      geoLang: 'en'
    },
    ja: {
      place: '場所', searchPh: '都市名や地名', hintType: '地名を入力してください', hintSearching: '検索中…',
      hintNone: '見つかりませんでした。別の表記で試してください。', hintOffline: '検索サービスに接続できません。インターネット接続を確認してください。',
      below: '地平線の下', now: '現在', best: 'ベストタイム',
      weather: '天気', chance: '見える確率', colorConf: '色と信頼度', noData: 'データなし',
      cloud: '雲量', humidity: '湿度', temp: '気温', pressure: '気圧', haze: 'もや', airmass: '大気の厚さ',
      alt: '高度', dir: '方角', dist: '距離', diam: '視直径', squash: '扁平率', looks: '見かけの大きさ',
      km: 'km', mi: 'マイル', hpa: 'hPa', estimate: '推定',
      rise: '↑ 月の出', transit: '◦ 南中', set: '↓ 月の入り', noRiseSet: 'この日は月の出も月の入りもありません',
      legend1: 'ミニ月はその夜のベストタイムの姿。暗いほど見える確率が低くなります。',
      legend2: '数字は色の信頼度。≈ は過去10年の天気からの推定です。',
      srcForecast: (m, n) => `${m}予報・Open-Meteo・${n}メンバー`, srcClimate: (y, n) => `気候統計${y}年・Open-Meteo・${n}件`,
      srcArchive: '過去の天気・Open-Meteo', srcNone: '天気データなし',
      licenses: 'ライセンスと出典', back: '戻る', licNote: 'MoonTrackはオープンなデータとコンポーネントを利用しています。項目を押すとライセンスを表示します。',
      tipBest: 'ベストタイム', tipDay: '（明るい空）', tipIllum: '輝面比', tipChance: '見える確率', tipConf: '色の信頼度',
      settings: '設定', language: '言語', tempUnit: '気温', timeFmt: '時刻', distUnit: '距離',
      about: 'このアプリについて', version: 'バージョン', built: 'リリース日', author: '作成者', close: '閉じる',
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      monthsGen: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      wdShort: ['月', '火', '水', '木', '金', '土', '日'],
      wdLong: ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日'],
      dateLong: (d, m, y, wd) => `${y}年${m}${d}日（${wd}）`,
      dayMonth: (d, m) => `${m}${d}日`,
      dateShort: (d, mi, y) => `${y}年${mi + 1}月${d}日`,
      phases: ['新月', '三日月', '上弦の月', '十三夜月', '満月', '寝待月', '下弦の月', '有明月'],
      colors: { white: '白', yellowish: '淡い黄色', yellow: '黄色', orange: 'オレンジ', red: '赤' },
      compass: ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'],
      h24: '24時間', h12: '12時間', am: '午前', pm: '午後', ampmFirst: true,
      geoLang: 'ja'
    }
  };

  const DEFAULTS = { lang: 'en', temp: 'c', time: '24', dist: 'km' };
  let settings = { ...DEFAULTS };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('mt.settings')) || {}); } catch (e) {}
  if (!DICT[settings.lang]) settings.lang = 'ru';

  function save() { try { localStorage.setItem('mt.settings', JSON.stringify(settings)); } catch (e) {} }
  function t(key) { return DICT[settings.lang][key]; }

  function phaseName(ph) {
    const i = ph < 6 || ph >= 354 ? 0 : ph < 84 ? 1 : ph < 96 ? 2 : ph < 174 ? 3 : ph < 186 ? 4 : ph < 264 ? 5 : ph < 276 ? 6 : 7;
    return t('phases')[i];
  }
  function compass(az) { return t('compass')[Math.round(az / 22.5) % 16]; }

  function fmtTime(minutes) {
    const h = Math.floor(minutes / 60) % 24, m = minutes % 60, mm = String(m).padStart(2, '0');
    if (settings.time === '12') {
      const h12 = h % 12 === 0 ? 12 : h % 12;
      const ap = h < 12 ? t('am') : t('pm');
      return t('ampmFirst') ? `${ap}${h12}:${mm}` : `${h12}:${mm} ${ap}`;
    }
    return String(h).padStart(2, '0') + ':' + mm;
  }
  function fmtTemp(c) { return settings.temp === 'f' ? (c * 9 / 5 + 32).toFixed(0) + '°F' : c.toFixed(1) + '°C'; }
  function fmtDist(km) {
    const loc = { ru: 'ru-RU', en: 'en-US', ja: 'ja-JP' }[settings.lang];
    return settings.dist === 'mi'
      ? Math.round(km * 0.621371).toLocaleString(loc) + ' ' + t('mi')
      : Math.round(km).toLocaleString(loc) + ' ' + t('km');
  }

  MT.i18n = {
    t, phaseName, compass, fmtTime, fmtTemp, fmtDist,
    get: () => settings,
    set(k, v) { settings[k] = v; save(); }
  };
})();
