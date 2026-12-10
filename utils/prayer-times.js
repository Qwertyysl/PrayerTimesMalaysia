/**
 * Shared prayer-times helpers used by the background page, popup and options.
 *
 * Times are fetched for the user's JAKIM zone and stored both as display
 * strings (e.g. "1:02 PM") and as epoch timestamps. Scheduling always uses the
 * timestamps, so it does not depend on how a browser formats times or on the
 * computer's time zone. Display strings are always in Malaysia time.
 */
(function(global) {
  'use strict';

  const TIME_ZONE = 'Asia/Kuala_Lumpur';
  const DEFAULT_LOCATION = 'trg01';
  const LOCATION_PATTERN = /^[a-z]{3}\d{2}$/;
  const FETCH_TIMEOUT_MS = 15000;
  const MAX_DATA_AGE_HOURS = 6;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const PRAYERS = [
    { key: 'subuh', name: 'Subuh', api: 'fajr' },
    { key: 'zohor', name: 'Zohor', api: 'dhuhr' },
    { key: 'asar', name: 'Asar', api: 'asr' },
    { key: 'maghrib', name: 'Maghrib', api: 'maghrib' },
    { key: 'isha', name: 'Isyak', api: 'isha' }
  ];

  const dateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric'
  });
  const timeFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true
  });

  const hourFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit', hourCycle: 'h23'
  });

  // Malay display parts, e.g. { time: '4:23', period: 'petang' }.
  function formatMalayTime(timestampMs) {
    const parts = hourFormatter.formatToParts(new Date(timestampMs));
    const hours = Number((parts.find((p) => p.type === 'hour') || {}).value) % 24;
    const minutes = (parts.find((p) => p.type === 'minute') || {}).value || '00';
    let period = 'malam';
    if (hours < 12) {
      period = 'pagi';
    } else if (hours < 14) {
      period = 'tengah hari';
    } else if (hours < 19) {
      period = 'petang';
    }
    const hours12 = hours % 12 === 0 ? 12 : hours % 12;
    return { time: `${hours12}:${minutes}`, period };
  }

  function normalizeLocation(code) {
    const value = String(code || '').trim().toLowerCase();
    return LOCATION_PATTERN.test(value) ? value : DEFAULT_LOCATION;
  }

  // Calendar date (year, month, day) in Malaysia for the given instant.
  function getMalaysiaDateParts(date = new Date()) {
    const parts = dateFormatter.formatToParts(date);
    const get = (type) => Number((parts.find((p) => p.type === type) || {}).value);
    return { year: get('year'), month: get('month'), day: get('day') };
  }

  function getDateKey(date = new Date()) {
    const { year, month, day } = getMalaysiaDateParts(date);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Display string such as "1:02 PM". Any special whitespace some browsers
  // emit (e.g. U+202F) is normalised to a plain space.
  function formatTime(timestampMs) {
    return timeFormatter.format(new Date(timestampMs)).replace(/\s+/g, ' ');
  }

  // Accepts "5:40 AM", "5:40 PM", "13:02" and "13:02:00".
  function parseTime(value) {
    if (typeof value !== 'string') {
      return null;
    }
    const match = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?\s*$/.exec(value);
    if (!match) {
      return null;
    }
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const period = match[3] ? match[3].toUpperCase() : null;

    if (period) {
      if (hours < 1 || hours > 12) {
        return null;
      }
      if (period === 'PM' && hours !== 12) {
        hours += 12;
      } else if (period === 'AM' && hours === 12) {
        hours = 0;
      }
    }
    if (hours > 23 || minutes > 59) {
      return null;
    }
    return { hours, minutes };
  }

  // Epoch ms for a Malaysia wall-clock time on the given YYYY-MM-DD date.
  // Malaysia has no daylight saving, so the offset is always +08:00.
  function malaysiaWallClockToTimestamp(dateKey, hours, minutes) {
    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    return Date.parse(`${dateKey}T${hh}:${mm}:00+08:00`);
  }

  async function fetchJson(url) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
    try {
      const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
      }
      return await response.json();
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  function buildPrayerTimes(timestamps, location, dateKey, source) {
    const result = { timestamps: {}, date: dateKey, location, source };
    for (const prayer of PRAYERS) {
      const ts = timestamps[prayer.key];
      if (!Number.isFinite(ts)) {
        throw new Error(`Missing ${prayer.name} time from ${source}`);
      }
      result.timestamps[prayer.key] = ts;
      result[prayer.key] = formatTime(ts);
    }
    return result;
  }

  // Primary source: api.waktusolat.app (mirrors JAKIM data, epoch seconds).
  async function fetchFromWaktuSolat(location, now) {
    const data = await fetchJson(`https://api.waktusolat.app/v2/solat/${encodeURIComponent(location)}`);
    const today = getMalaysiaDateParts(now);

    if (!data || !Array.isArray(data.prayers)) {
      throw new Error('Unexpected response from waktusolat.app');
    }
    if ((data.year && Number(data.year) !== today.year) ||
        (data.month_number && Number(data.month_number) !== today.month)) {
      throw new Error('waktusolat.app returned a different month');
    }

    const day = data.prayers.find((item) => Number(item.day) === today.day);
    if (!day) {
      throw new Error('No prayer times for today from waktusolat.app');
    }

    const timestamps = {};
    for (const prayer of PRAYERS) {
      timestamps[prayer.key] = Number(day[prayer.api]) * 1000;
    }
    return buildPrayerTimes(timestamps, location, getDateKey(now), 'waktusolat.app');
  }

  // Fallback source: JAKIM's own e-Solat API, for the same zone.
  async function fetchFromESolat(location, now) {
    const zone = encodeURIComponent(location.toUpperCase());
    const data = await fetchJson(
      `https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&zone=${zone}&period=today`
    );
    const day = data && Array.isArray(data.prayerTime) ? data.prayerTime[0] : null;
    if (!day) {
      throw new Error('Unexpected response from e-Solat');
    }

    const dateKey = getDateKey(now);
    const timestamps = {};
    for (const prayer of PRAYERS) {
      const parsed = parseTime(day[prayer.api]);
      timestamps[prayer.key] = parsed
        ? malaysiaWallClockToTimestamp(dateKey, parsed.hours, parsed.minutes)
        : NaN;
    }
    return buildPrayerTimes(timestamps, location, dateKey, 'JAKIM e-Solat');
  }

  /**
   * Fetch today's prayer times for a JAKIM zone. Tries waktusolat.app first,
   * then JAKIM e-Solat. Both are zone-specific, so a fallback never returns
   * times for a different place. Throws if both fail.
   */
  async function getPrayerTimes(locationCode = DEFAULT_LOCATION) {
    const location = normalizeLocation(locationCode);
    const now = new Date();
    const errors = [];

    for (const source of [fetchFromWaktuSolat, fetchFromESolat]) {
      try {
        return await source(location, now);
      } catch (error) {
        errors.push(error && error.message ? error.message : String(error));
      }
    }
    throw new Error(`Could not fetch prayer times for ${location.toUpperCase()}: ${errors.join('; ')}`);
  }

  /**
   * True when stored data should be refreshed: missing, from an older format,
   * from another day, for another zone, or older than MAX_DATA_AGE_HOURS.
   */
  function isStale(prayerTimes, lastUpdated, locationCode, now = new Date()) {
    if (!prayerTimes || !lastUpdated || !prayerTimes.timestamps) {
      return true;
    }
    if (prayerTimes.date !== getDateKey(now)) {
      return true;
    }
    if (locationCode && prayerTimes.location !== normalizeLocation(locationCode)) {
      return true;
    }
    const ageHours = (now.getTime() - new Date(lastUpdated).getTime()) / (60 * 60 * 1000);
    return !(ageHours >= 0 && ageHours <= MAX_DATA_AGE_HOURS);
  }

  /**
   * Today's five prayers as [{ key, name, time, timestamp }]. Uses stored
   * timestamps when they are for today; otherwise (e.g. after midnight while
   * offline) it places yesterday's wall-clock times on today's date, which is
   * accurate to within a minute or two.
   */
  function getSchedule(prayerTimes, now = new Date()) {
    if (!prayerTimes) {
      return [];
    }
    const todayKey = getDateKey(now);
    const useTimestamps = prayerTimes.timestamps && prayerTimes.date === todayKey;

    return PRAYERS.map((prayer) => {
      let timestamp = useTimestamps ? Number(prayerTimes.timestamps[prayer.key]) : NaN;
      if (!Number.isFinite(timestamp)) {
        const parsed = parseTime(prayerTimes[prayer.key]);
        timestamp = parsed ? malaysiaWallClockToTimestamp(todayKey, parsed.hours, parsed.minutes) : NaN;
      }
      if (!Number.isFinite(timestamp)) {
        return null;
      }
      return { key: prayer.key, name: prayer.name, time: formatTime(timestamp), timestamp };
    }).filter(Boolean);
  }

  /**
   * The next prayer after `now`, with the time remaining. After Isyak this is
   * tomorrow's Subuh (estimated from today's Subuh).
   */
  function getNextPrayer(prayerTimes, now = new Date()) {
    const schedule = getSchedule(prayerTimes, now);
    if (schedule.length === 0) {
      return null;
    }
    const nowMs = now.getTime();
    let next = schedule.find((prayer) => prayer.timestamp > nowMs);
    if (!next) {
      const first = schedule[0];
      next = { ...first, timestamp: first.timestamp + DAY_MS, tomorrow: true };
    }
    const totalMinutes = Math.max(0, Math.ceil((next.timestamp - nowMs) / 60000));
    return {
      key: next.key,
      name: next.name,
      time: next.time,
      timestamp: next.timestamp,
      tomorrow: Boolean(next.tomorrow),
      hours: Math.floor(totalMinutes / 60),
      minutes: totalMinutes % 60,
      totalMinutes
    };
  }

  const PrayerTimesCalculator = {
    TIME_ZONE,
    DEFAULT_LOCATION,
    PRAYERS: PRAYERS.map((p) => ({ ...p })),
    normalizeLocation,
    getDateKey,
    formatTime,
    formatMalayTime,
    parseTime,
    getPrayerTimes,
    isStale,
    getSchedule,
    getNextPrayer
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PrayerTimesCalculator;
  }
  global.PrayerTimesCalculator = PrayerTimesCalculator;
})(typeof globalThis !== 'undefined' ? globalThis : window);
