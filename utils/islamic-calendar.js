(function(global) {
  'use strict';

  const MONTHS = [
    'Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir',
    'Jamadilawal', 'Jamadilakhir', 'Rejab', 'Syaaban',
    'Ramadan', 'Syawal', 'Zulkaedah', 'Zulhijah'
  ];

  function getPart(parts, type) {
    const part = parts.find((item) => item.type === type);
    return part ? part.value : '';
  }

  function getDate(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'numeric', year: 'numeric'
    }).formatToParts(date);
    const month = Number(getPart(parts, 'month'));

    if (!month || !MONTHS[month - 1]) {
      throw new Error('Islamic calendar is not supported by this browser');
    }

    return {
      day: Number(getPart(parts, 'day')),
      month,
      monthName: MONTHS[month - 1],
      year: Number(getPart(parts, 'year'))
    };
  }

  function format(date = new Date()) {
    const hijri = getDate(date);
    return formatDate(hijri);
  }

  function formatDate(hijri) {
    return `${hijri.day} ${hijri.monthName} ${hijri.year}H`;
  }

  function greeting(date = new Date()) {
    return `Salam ${getDate(date).monthName}`;
  }

  async function getOfficialDate() {
    const response = await fetch(
      'https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&zone=WLY01&period=today'
    );

    if (!response.ok) {
      throw new Error(`JAKIM Hijri request failed with status ${response.status}`);
    }

    const data = await response.json();
    const hijriValue = data && data.prayerTime && data.prayerTime[0] && data.prayerTime[0].hijri;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hijriValue || '');

    if (!match) {
      throw new Error('JAKIM returned an invalid Hijri date');
    }

    const month = Number(match[2]);
    return {
      day: Number(match[3]),
      month,
      monthName: MONTHS[month - 1],
      year: Number(match[1]),
      source: 'JAKIM e-Solat'
    };
  }

  async function resolveDate(date = new Date()) {
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      try {
        return await getOfficialDate();
      } catch (error) {
        console.warn('JAKIM Hijri date unavailable; using local calendar fallback:', error);
      }
    }

    return { ...getDate(date), source: 'local fallback' };
  }

  global.IslamicCalendar = {
    getDate, getOfficialDate, resolveDate, format, formatDate, greeting, MONTHS: [...MONTHS]
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
