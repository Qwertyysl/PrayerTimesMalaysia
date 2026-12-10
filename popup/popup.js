// Popup: "Garis Hari" layout — a big countdown and the day as one line.

const Prayer = PrayerTimesCalculator;

const DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos',
  'September', 'Oktober', 'November', 'Disember'];
const IMSAK_MINUTES_BEFORE_SUBUH = 10;
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const state = {
  prayerTimes: null,
  location: Prayer.DEFAULT_LOCATION,
  hijri: null,
  theme: null,
  error: false
};

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// Dates and greetings

function malaysiaDateParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: Prayer.TIME_ZONE, weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric'
  }).formatToParts(date);
  const get = (type) => (parts.find((p) => p.type === type) || {}).value;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { weekday, day: Number(get('day')), month: Number(get('month')), year: Number(get('year')) };
}

function gregorianLine(date) {
  const d = malaysiaDateParts(date);
  return `${DAYS[d.weekday]}, ${d.day} ${MONTHS[d.month - 1]} ${d.year}`;
}

function hijriText() {
  return state.hijri ? IslamicCalendar.formatDate(state.hijri) : '';
}

function isRamadanToday() {
  return Boolean(state.hijri && state.hijri.month === 9);
}

function greetingFor(season) {
  const hijri = state.hijri;
  if (season === 'ramadhan') {
    return {
      title: 'Ramadan al-Mubarak',
      sub: hijri && hijri.month === 9 ? `Hari ke-${hijri.day} berpuasa` : hijriText()
    };
  }
  if (season === 'raya') {
    return {
      title: 'Selamat Hari Raya Aidilfitri',
      sub: hijri && hijri.month === 10 ? 'Maaf zahir dan batin' : hijriText()
    };
  }
  return { title: 'Assalamualaikum', sub: hijriText() };
}

// ---------------------------------------------------------------------------
// Building the day

/**
 * Entries for the day line. In Ramadan an Imsak entry is added and
 * Maghrib/Isyak get "berbuka"/"tarawih" tags.
 */
function buildDay(now) {
  const schedule = Prayer.getSchedule(state.prayerTimes, now);
  const ramadan = isRamadanToday();
  const entries = schedule.map((prayer) => ({ ...prayer }));

  if (ramadan && entries.length) {
    const imsak = entries[0].timestamp - IMSAK_MINUTES_BEFORE_SUBUH * MINUTE;
    entries.unshift({ key: 'imsak', name: 'Imsak', timestamp: imsak });
    entries.forEach((entry) => {
      if (entry.key === 'maghrib') entry.tag = 'berbuka';
      if (entry.key === 'isha') entry.tag = 'tarawih';
    });
  }
  return entries;
}

/**
 * What the big countdown counts down to. Normally the next prayer; in
 * Ramadan, during the fast it counts down to berbuka (Maghrib) and before
 * dawn to Imsak.
 */
function countdownTarget(entries, now) {
  const nowMs = now.getTime();
  if (!entries.length) return null;

  if (isRamadanToday()) {
    const imsak = entries.find((e) => e.key === 'imsak');
    const maghrib = entries.find((e) => e.key === 'maghrib');
    if (imsak && nowMs < imsak.timestamp) {
      return { entry: imsak, label: 'imsak', timestamp: imsak.timestamp };
    }
    if (maghrib && nowMs < maghrib.timestamp) {
      return { entry: maghrib, label: 'berbuka', timestamp: maghrib.timestamp };
    }
  }

  const upcoming = entries.find((e) => e.key !== 'imsak' && e.timestamp > nowMs);
  if (upcoming) {
    return { entry: upcoming, label: upcoming.name, timestamp: upcoming.timestamp };
  }
  // After Isyak: tomorrow's first entry (Subuh, or Imsak in Ramadan).
  const first = entries[0];
  return { entry: first, label: first.key === 'imsak' ? 'imsak' : first.name, timestamp: first.timestamp + DAY };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function timelineRow(className, time, name, tag) {
  const li = el('li', className);
  li.append(el('span', 't-time', time), el('span', 't-dot'));
  const nameCell = el('span', 't-name');
  nameCell.append(el('span', '', name));
  if (tag) nameCell.append(el('span', 't-tag', tag));
  li.append(nameCell);
  return li;
}

function renderTimeline(entries, target, now) {
  const nowMs = now.getTime();
  const rows = [];
  let nowInserted = false;

  entries.forEach((entry) => {
    if (!nowInserted && entry.timestamp > nowMs) {
      const t = Prayer.formatMalayTime(nowMs);
      rows.push(timelineRow('now', t.time, 'sekarang'));
      nowInserted = true;
    }
    const isPast = entry.timestamp <= nowMs;
    const isTarget = target && target.entry.key === entry.key && target.timestamp === entry.timestamp;
    const className = isPast ? 'past' : (isTarget ? 'next' : '');
    rows.push(timelineRow(className, Prayer.formatMalayTime(entry.timestamp).time, entry.name, entry.tag));
  });

  if (!nowInserted) {
    const t = Prayer.formatMalayTime(nowMs);
    rows.push(timelineRow('now', t.time, 'sekarang'));
  }
  $('timeline').replaceChildren(...rows);
}

function renderHero(target, now) {
  const countdown = $('countdown');
  const heroLine = $('hero-line');

  if (!target) {
    countdown.textContent = '--:--';
    heroLine.textContent = state.error
      ? 'Tak dapat ambil waktu solat. Cuba Muat semula.'
      : 'Memuatkan waktu solat…';
    return;
  }

  const totalMinutes = Math.max(0, Math.ceil((target.timestamp - now.getTime()) / MINUTE));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const at = Prayer.formatMalayTime(target.timestamp);
  const strong = el('strong', '', target.label);

  if (hours > 0) {
    countdown.textContent = `${hours}:${String(minutes).padStart(2, '0')}`;
    heroLine.replaceChildren('jam lagi ke ', strong, `, ${at.time} ${at.period}`);
  } else {
    countdown.textContent = String(minutes);
    heroLine.replaceChildren(`minit lagi ke `, strong, `, ${at.time} ${at.period}`);
  }
}

function render() {
  const now = new Date();
  const season = state.theme ? state.theme.season : 'biasa';
  const greeting = greetingFor(season);

  $('greeting').textContent = greeting.title;
  $('sub-greeting').textContent = greeting.sub;
  $('location-code').textContent = state.location.toUpperCase();
  $('date-line').textContent = gregorianLine(now);

  if (!state.prayerTimes) {
    renderHero(null, now);
    $('timeline').replaceChildren();
    return;
  }

  const entries = buildDay(now);
  const target = countdownTarget(entries, now);
  renderHero(target, now);
  renderTimeline(entries, target, now);
}

// ---------------------------------------------------------------------------
// Data

function showPrayerTimes(prayerTimes) {
  state.prayerTimes = prayerTimes;
  state.error = false;
  render();
}

async function requestFromBackground() {
  try {
    const response = await browser.runtime.sendMessage({ type: 'forceUpdatePrayerTimes' });
    if (response && response.prayerTimes) {
      showPrayerTimes(response.prayerTimes);
      return true;
    }
  } catch (error) {
    console.error('Error requesting prayer times from background:', error);
  }
  return false;
}

// Last resort if the background page did not answer.
async function fetchDirectly() {
  try {
    const prayerTimes = await Prayer.getPrayerTimes(state.location);
    await browser.storage.local.set({ prayerTimes, lastUpdated: new Date().toISOString() });
    showPrayerTimes(prayerTimes);
  } catch (error) {
    console.error('Error fetching prayer times:', error);
    const { prayerTimes } = await browser.storage.local.get('prayerTimes').catch(() => ({}));
    if (prayerTimes) {
      showPrayerTimes(prayerTimes);
    } else {
      state.error = true;
      render();
    }
  }
}

async function loadPrayerTimes(force = false) {
  const stored = await browser.storage.local.get(['prayerTimes', 'selectedLocation', 'lastUpdated']);
  state.location = Prayer.normalizeLocation(stored.selectedLocation);

  if (!force && !Prayer.isStale(stored.prayerTimes, stored.lastUpdated, state.location)) {
    showPrayerTimes(stored.prayerTimes);
    return;
  }
  if (stored.prayerTimes) {
    // Show what we have while fetching.
    showPrayerTimes(stored.prayerTimes);
  }
  if (!(await requestFromBackground())) {
    await fetchDirectly();
  }
}

// ---------------------------------------------------------------------------
// Adzan status

async function checkAdzanStatus() {
  try {
    const status = await browser.runtime.sendMessage({ type: 'getAdzanStatus' });
    const box = $('adzan-status');
    if (status && status.isPlaying && status.startTime) {
      const elapsed = (Date.now() - status.startTime) / 1000;
      const remaining = Math.max(0, (status.totalDuration || 300) - elapsed);
      $('adzan-countdown').textContent =
        `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(Math.floor(remaining % 60)).padStart(2, '0')}`;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  } catch (error) {
    console.error('Error checking adzan status:', error);
  }
}

// ---------------------------------------------------------------------------
// Theme

function showThemeIcon(theme) {
  $('icon-moon').hidden = theme.dark;
  $('icon-sun').hidden = !theme.dark;
}

async function applyTheme() {
  state.theme = await AppTheme.apply(state.hijri);
  showThemeIcon(state.theme);
  render();
}

async function toggleDarkMode() {
  const dark = !(state.theme && state.theme.dark);
  await browser.storage.local.set({ darkMode: dark });
  await applyTheme();
}

// ---------------------------------------------------------------------------
// Start

document.addEventListener('DOMContentLoaded', () => {
  try {
    state.hijri = IslamicCalendar.getDate();
  } catch (error) {
    state.hijri = null;
  }

  applyTheme();
  AppTheme.watch((theme) => {
    state.theme = theme;
    showThemeIcon(theme);
    render();
  }, () => state.hijri);

  IslamicCalendar.resolveDate().then((hijri) => {
    state.hijri = hijri;
    applyTheme();
  }).catch(() => {});

  $('refresh-btn').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await loadPrayerTimes(true);
    } finally {
      button.disabled = false;
    }
  });
  $('settings-btn').addEventListener('click', () => browser.runtime.openOptionsPage());
  $('theme-toggle').addEventListener('click', toggleDarkMode);
  $('stop-adzan-btn').addEventListener('click', () => {
    browser.runtime.sendMessage({ type: 'stopAdzan' });
    $('adzan-status').hidden = true;
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.prayerTimes && changes.prayerTimes.newValue) {
      showPrayerTimes(changes.prayerTimes.newValue);
    }
    if (changes.selectedLocation) {
      state.location = Prayer.normalizeLocation(changes.selectedLocation.newValue);
      render();
    }
  });

  loadPrayerTimes().catch((error) => {
    console.error('Error loading prayer times:', error);
    fetchDirectly();
  });

  checkAdzanStatus();
  setInterval(checkAdzanStatus, 1000);
  // Keep the countdown and the "now" marker moving.
  setInterval(render, 15000);
});
