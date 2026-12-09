// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const Prayer = require('../utils/prayer-times.js');

// 9 Dec 2026 in Malaysia (UTC+8); TRG01 times from JAKIM for that day.
const DAY = '2026-12-09';
const at = (hhmm) => new Date(`${DAY}T${hhmm}:00+08:00`);
const TIMES = { fajr: '05:51', dhuhr: '13:02', asr: '16:23', maghrib: '18:56', isha: '20:10' };

function waktuSolatResponse() {
  const prayers = [];
  for (let day = 1; day <= 31; day++) {
    const date = `2026-12-${String(day).padStart(2, '0')}`;
    const entry = { day };
    for (const [api, hhmm] of Object.entries(TIMES)) {
      entry[api] = Date.parse(`${date}T${hhmm}:00+08:00`) / 1000;
    }
    prayers.push(entry);
  }
  return { zone: 'TRG01', year: 2026, month: 'DEC', month_number: 12, prayers };
}

function eSolatResponse() {
  const day = {};
  for (const [api, hhmm] of Object.entries(TIMES)) {
    day[api] = `${hhmm}:00`;
  }
  return { prayerTime: [day], status: 'OK!' };
}

function mockFetch(handlers) {
  const calls = [];
  global.fetch = async (url) => {
    calls.push(url);
    const handler = handlers.find(([match]) => url.includes(match));
    if (!handler || handler[1] === null) {
      return { ok: false, status: 503, json: async () => ({}) };
    }
    return { ok: true, status: 200, json: async () => handler[1] };
  };
  return calls;
}

function withNow(date, fn) {
  const RealDate = Date;
  global.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [date.getTime()])); }
    static now() { return date.getTime(); }
  };
  try {
    return fn();
  } finally {
    global.Date = RealDate;
  }
}

test('parseTime accepts 12h, 24h and narrow no-break space', () => {
  assert.deepStrictEqual(Prayer.parseTime('5:40 AM'), { hours: 5, minutes: 40 });
  assert.deepStrictEqual(Prayer.parseTime('12:05 AM'), { hours: 0, minutes: 5 });
  assert.deepStrictEqual(Prayer.parseTime('12:30 PM'), { hours: 12, minutes: 30 });
  assert.deepStrictEqual(Prayer.parseTime('20:10:00'), { hours: 20, minutes: 10 });
  assert.strictEqual(Prayer.parseTime('13:00 PM'), null);
  assert.strictEqual(Prayer.parseTime('nonsense'), null);
});

test('normalizeLocation rejects unexpected values', () => {
  assert.strictEqual(Prayer.normalizeLocation('SBH07'), 'sbh07');
  assert.strictEqual(Prayer.normalizeLocation('../x'), 'trg01');
  assert.strictEqual(Prayer.normalizeLocation(undefined), 'trg01');
});

test('getPrayerTimes uses waktusolat.app for the selected zone', async () => {
  const calls = mockFetch([['waktusolat', waktuSolatResponse()]]);
  const times = await withNow(at('10:00'), () => Prayer.getPrayerTimes('SBH07'));
  assert.match(calls[0], /\/v2\/solat\/sbh07$/);
  assert.strictEqual(times.location, 'sbh07');
  assert.strictEqual(times.date, DAY);
  assert.strictEqual(times.zohor, '1:02 PM');
  assert.strictEqual(times.timestamps.isha, at('20:10').getTime());
});

test('fallback is JAKIM e-Solat for the same zone, never another city', async () => {
  const calls = mockFetch([['waktusolat', null], ['e-solat', eSolatResponse()]]);
  const times = await withNow(at('10:00'), () => Prayer.getPrayerTimes('swk08'));
  assert.ok(calls[1].includes('zone=SWK08'));
  assert.ok(!calls.some((url) => url.includes('aladhan')));
  assert.strictEqual(times.source, 'JAKIM e-Solat');
  assert.strictEqual(times.date, DAY);
  assert.strictEqual(times.timestamps.subuh, at('05:51').getTime());
});

test('getPrayerTimes throws when both sources fail', async () => {
  mockFetch([]);
  await assert.rejects(() => withNow(at('10:00'), () => Prayer.getPrayerTimes('trg01')));
});

test('isStale: other day, other zone, old format, too old', () => {
  const times = { date: DAY, location: 'trg01', timestamps: {} };
  const now = at('10:00');
  const fresh = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  assert.strictEqual(Prayer.isStale(times, fresh, 'trg01', now), false);
  assert.strictEqual(Prayer.isStale(times, fresh, 'sgr01', now), true);
  assert.strictEqual(Prayer.isStale({ ...times, date: '2026-12-08' }, fresh, 'trg01', now), true);
  assert.strictEqual(Prayer.isStale({ subuh: '5:51 AM', date: DAY }, fresh, 'trg01', now), true);
  const old = new Date(now.getTime() - 7 * 60 * 60 * 1000).toISOString();
  assert.strictEqual(Prayer.isStale(times, old, 'trg01', now), true);
});

test('getNextPrayer moves on after each prayer and wraps to Subuh', async () => {
  mockFetch([['waktusolat', waktuSolatResponse()]]);
  const times = await withNow(at('10:00'), () => Prayer.getPrayerTimes('trg01'));

  let next = Prayer.getNextPrayer(times, at('13:01'));
  assert.strictEqual(next.name, 'Zohor');
  assert.strictEqual(next.totalMinutes, 1);

  next = Prayer.getNextPrayer(times, new Date(at('13:02').getTime() + 30000));
  assert.strictEqual(next.name, 'Asar');

  next = Prayer.getNextPrayer(times, at('22:00'));
  assert.strictEqual(next.name, 'Subuh');
  assert.strictEqual(next.tomorrow, true);
  assert.strictEqual(next.totalMinutes, 7 * 60 + 51);
});

test('getSchedule reuses yesterday\'s wall-clock times when offline after midnight', () => {
  const yesterday = {
    subuh: '5:50 AM', zohor: '1:01 PM', asar: '4:22 PM', maghrib: '6:55 PM', isha: '8:09 PM',
    date: '2026-12-08', timestamps: { subuh: 0, zohor: 0, asar: 0, maghrib: 0, isha: 0 }
  };
  const schedule = Prayer.getSchedule(yesterday, at('00:30'));
  assert.strictEqual(schedule.length, 5);
  assert.strictEqual(schedule[1].timestamp, at('13:01').getTime());
});
