// Background script for prayer times extension.
// utils/prayer-times.js is loaded before this file (see manifest.json), so
// PrayerTimesCalculator is always available here.

const Prayer = PrayerTimesCalculator;

const ALARM_NAMES = {
  UPDATE_PRAYER_TIMES: 'updatePrayerTimes',
  CHECK_NEXT_PRAYER: 'checkNextPrayer',
  CHECK_MINUTE_WARNINGS: 'checkMinuteWarnings'
};
// Fired ~10 seconds after adzan finishes to resume media playback.
const UNMUTE_ALARM = 'unmuteTabsAfterAdzan';

const WARNING_MINUTES = new Set([1, 2, 3, 4, 5]);
// An alarm can fire a little late; still start the adzan if we are within
// this window after the prayer time (the trigger key prevents repeats).
const PRAYER_TRIGGER_WINDOW_MS = 2 * 60 * 1000;
// After a failed fetch, wait this long before trying again on our own.
const FETCH_RETRY_DELAY_MS = 5 * 60 * 1000;

const TRIGGERED_KEYS_STORAGE_KEY = 'triggeredPrayerKeys';
const MAX_TRIGGERED_KEYS = 200;
const ADZAN_SESSION_STORAGE_KEY = 'adzanSessionState';
// Sentinel used while the adzan tab is being created.
const ADZAN_TAB_PENDING = -1;
// Needed only for pausing <video>/<audio> inside web pages. It is an optional
// permission that the options page requests when the user turns the feature on.
const PAGE_ACCESS_PERMISSION = { origins: ['<all_urls>'] };

const BADGE_NAMES = {
  subuh: 'SBH',
  zohor: 'ZHR',
  asar: 'ASR',
  maghrib: 'MGR',
  isha: 'ISA'
};

// ---------------------------------------------------------------------------
// Small helpers

// Serialises async work that reads and writes the same storage keys, so the
// two per-minute alarms cannot overwrite each other's changes.
let lockChain = Promise.resolve();
function withLock(task) {
  const run = lockChain.then(task, task);
  lockChain = run.catch(() => {});
  return run;
}

// Records that a notification/adzan has fired. Stored in storage (not only in
// memory) because this non-persistent background page can be unloaded and
// restarted at any time. Returns false if the key was already recorded.
function markTriggered(triggerKey) {
  return withLock(async () => {
    const result = await browser.storage.local.get(TRIGGERED_KEYS_STORAGE_KEY);
    const keys = Array.isArray(result[TRIGGERED_KEYS_STORAGE_KEY]) ? result[TRIGGERED_KEYS_STORAGE_KEY] : [];
    if (keys.includes(triggerKey)) {
      return false;
    }
    keys.push(triggerKey);
    await browser.storage.local.set({
      [TRIGGERED_KEYS_STORAGE_KEY]: keys.slice(-MAX_TRIGGERED_KEYS)
    });
    return true;
  });
}

function minuteKey(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 16);
}

function ensureAlarms() {
  browser.alarms.create(ALARM_NAMES.UPDATE_PRAYER_TIMES, { periodInMinutes: 30 });
  browser.alarms.create(ALARM_NAMES.CHECK_NEXT_PRAYER, { periodInMinutes: 1 });
  browser.alarms.create(ALARM_NAMES.CHECK_MINUTE_WARNINGS, { periodInMinutes: 1 });
}

ensureAlarms();

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAMES.UPDATE_PRAYER_TIMES) {
    updatePrayerTimes();
  } else if (alarm.name === ALARM_NAMES.CHECK_NEXT_PRAYER) {
    checkNextPrayer();
  } else if (alarm.name === ALARM_NAMES.CHECK_MINUTE_WARNINGS) {
    checkMinuteWarnings();
  } else if (alarm.name === UNMUTE_ALARM) {
    unpauseMediaAndUnmuteTabs();
  }
});

// ---------------------------------------------------------------------------
// Fetching and caching prayer times

let fetchInFlight = null;
let lastFetchFailureAt = 0;

/**
 * Returns prayer times for the selected zone, fetching new data only when the
 * stored data is stale (or `force` is true). Only one fetch runs at a time,
 * and after a failure automatic retries wait FETCH_RETRY_DELAY_MS. On failure
 * the previously stored data is kept and returned unchanged.
 */
async function updatePrayerTimes(force = false) {
  const stored = await browser.storage.local.get(['selectedLocation', 'prayerTimes', 'lastUpdated']);
  const location = Prayer.normalizeLocation(stored.selectedLocation);

  if (!force && !Prayer.isStale(stored.prayerTimes, stored.lastUpdated, location)) {
    updateBadgeText(stored.prayerTimes);
    return stored.prayerTimes;
  }

  if (!force && Date.now() - lastFetchFailureAt < FETCH_RETRY_DELAY_MS) {
    return stored.prayerTimes || null;
  }

  if (!fetchInFlight) {
    fetchInFlight = (async () => {
      try {
        const prayerTimes = await Prayer.getPrayerTimes(location);
        await browser.storage.local.set({
          prayerTimes,
          lastUpdated: new Date().toISOString()
        });
        lastFetchFailureAt = 0;
        return prayerTimes;
      } catch (error) {
        lastFetchFailureAt = Date.now();
        console.error('Error updating prayer times:', error);
        return null;
      } finally {
        fetchInFlight = null;
      }
    })();
  }

  const fresh = await fetchInFlight;
  const prayerTimes = fresh || stored.prayerTimes || null;
  updateBadgeText(prayerTimes);
  return prayerTimes;
}

// ---------------------------------------------------------------------------
// Badge

async function updateBadgeText(prayerTimes) {
  try {
    const { enableBadge } = await browser.storage.local.get('enableBadge');
    if (!enableBadge) {
      browser.browserAction.setBadgeText({ text: '' });
      return;
    }

    const next = prayerTimes ? Prayer.getNextPrayer(prayerTimes) : null;
    if (!next) {
      return;
    }

    browser.browserAction.setBadgeText({ text: BADGE_NAMES[next.key] || next.name.substring(0, 3) });
    browser.browserAction.setBadgeBackgroundColor({ color: '#667eea' });
  } catch (error) {
    console.error('Error updating badge text:', error);
  }
}

// ---------------------------------------------------------------------------
// Prayer time and warning checks

function themedText(appTheme, kind, prayerName, minutes) {
  if (kind === 'prayer') {
    if (appTheme === 'ramadhan') {
      return { title: '☪️ Ramadan Prayer Time', message: `Salam Ramadan! It's time for ${prayerName} prayer` };
    }
    if (appTheme === 'raya') {
      return { title: '✨ Salam Aidilfitri', message: `Maaf Zahir & Batin. It's time for ${prayerName} prayer` };
    }
    return { title: 'Prayer Time', message: `It's time for ${prayerName} prayer` };
  }

  let title = 'Prayer Time Reminder';
  if (appTheme === 'ramadhan') {
    title = '☪️ Ramadan Reminder';
  } else if (appTheme === 'raya') {
    title = '✨ Aidilfitri Reminder';
  }
  return { title, message: `${prayerName} prayer in ${minutes} minute${minutes > 1 ? 's' : ''}` };
}

function showNotification({ title, message }) {
  return browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('icons/icon-96.png'),
    title,
    message
  });
}

async function checkNextPrayer() {
  try {
    await restoreAdzanSessionState();
    // Don't start another adzan while one is playing or being created.
    if (adzanTabId !== null) {
      return;
    }

    const prayerTimes = await updatePrayerTimes();
    if (!prayerTimes) {
      return;
    }

    const settings = await browser.storage.local.get([
      'enableNotifications',
      'enableAthan',
      'muteTabsDuringAthan',
      'adzanVolume',
      'enableDoa',
      'appTheme'
    ]);

    const nowMs = Date.now();
    const currentPrayer = Prayer.getSchedule(prayerTimes, new Date(nowMs)).find((prayer) => {
      const elapsed = nowMs - prayer.timestamp;
      return elapsed >= 0 && elapsed < PRAYER_TRIGGER_WINDOW_MS;
    });

    if (!currentPrayer) {
      return;
    }

    const prayerKey = `prayer-${currentPrayer.key}-${minuteKey(currentPrayer.timestamp)}`;
    if (!(await markTriggered(prayerKey))) {
      return;
    }

    if (settings.enableNotifications !== false) {
      showNotification(themedText(settings.appTheme || 'classic', 'prayer', currentPrayer.name));
    }

    if (settings.enableAthan === true) {
      await playAdzanSound(
        settings.muteTabsDuringAthan === true,
        settings.adzanVolume,
        currentPrayer.name,
        settings.enableDoa === true
      );
    }
  } catch (error) {
    console.error('Error checking next prayer:', error);
  }
}

// Notifications 5, 4, 3, 2 and 1 minute before each prayer.
async function checkMinuteWarnings() {
  try {
    const settings = await browser.storage.local.get(['enableNotifications', 'appTheme']);
    if (settings.enableNotifications === false) {
      return;
    }

    const prayerTimes = await updatePrayerTimes();
    if (!prayerTimes) {
      return;
    }

    const now = new Date();
    const nowMs = now.getTime();
    const schedule = Prayer.getSchedule(prayerTimes, now);
    if (schedule.length > 0) {
      // Late at night the next Subuh is tomorrow; estimate it from today's.
      schedule.push({ ...schedule[0], timestamp: schedule[0].timestamp + 24 * 60 * 60 * 1000 });
    }

    for (const prayer of schedule) {
      const diffMs = prayer.timestamp - nowMs;
      if (diffMs <= 0 || diffMs > 5 * 60000) {
        continue;
      }

      const minutesRemaining = Math.ceil(diffMs / 60000);
      if (!WARNING_MINUTES.has(minutesRemaining)) {
        continue;
      }

      const warningKey = `warning-${prayer.key}-${minuteKey(prayer.timestamp)}-${minutesRemaining}`;
      if (!(await markTriggered(warningKey))) {
        continue;
      }

      showNotification(themedText(settings.appTheme || 'classic', 'warning', prayer.name, minutesRemaining));
    }
  } catch (error) {
    console.error('Error checking minute warnings:', error);
  }
}

// ---------------------------------------------------------------------------
// Adzan playback session state (persisted because this page can be unloaded)

let mutedTabs = [];
let pausedTabs = [];
let adzanNotificationId = null;
let adzanTabId = null;
let adzanStartTime = null;
let adzanTotalDuration = 0;

function normalizeTabIdList(tabIds) {
  if (!Array.isArray(tabIds)) {
    return [];
  }
  return [...new Set(
    tabIds
      .map((tabId) => Number(tabId))
      .filter((tabId) => Number.isInteger(tabId) && tabId >= 0)
  )];
}

function syncAdzanSessionState(state = {}) {
  mutedTabs = normalizeTabIdList(state.mutedTabs);
  pausedTabs = normalizeTabIdList(state.pausedTabs);
  adzanNotificationId = state.adzanNotificationId || null;
  adzanTabId = state.adzanTabId === ADZAN_TAB_PENDING || Number.isInteger(state.adzanTabId)
    ? state.adzanTabId
    : null;
  adzanStartTime = typeof state.adzanStartTime === 'number' ? state.adzanStartTime : null;
  adzanTotalDuration = typeof state.adzanTotalDuration === 'number' ? state.adzanTotalDuration : 0;
}

function getAdzanSessionState() {
  return {
    mutedTabs: [...mutedTabs],
    pausedTabs: [...pausedTabs],
    adzanNotificationId,
    adzanTabId,
    adzanStartTime,
    adzanTotalDuration
  };
}

function clearAdzanPlaybackState() {
  adzanTabId = null;
  adzanStartTime = null;
  adzanTotalDuration = 0;
}

async function restoreAdzanSessionState() {
  try {
    const result = await browser.storage.local.get(ADZAN_SESSION_STORAGE_KEY);
    if (result && result[ADZAN_SESSION_STORAGE_KEY]) {
      syncAdzanSessionState(result[ADZAN_SESSION_STORAGE_KEY]);

      let shouldPersist = false;

      if (adzanTabId === ADZAN_TAB_PENDING) {
        const adzanSessionAge = adzanStartTime ? Date.now() - adzanStartTime : Infinity;
        if (adzanSessionAge > 30000) {
          clearAdzanPlaybackState();
          shouldPersist = true;
        }
      } else if (Number.isInteger(adzanTabId) && adzanTabId >= 0) {
        try {
          await browser.tabs.get(adzanTabId);
        } catch (tabError) {
          clearAdzanPlaybackState();
          shouldPersist = true;
        }
      }

      if (shouldPersist) {
        await persistAdzanSessionState();
      }
    }
  } catch (error) {
    console.error('Error restoring adzan session state:', error);
  }

  return getAdzanSessionState();
}

async function persistAdzanSessionState() {
  try {
    await browser.storage.local.set({
      [ADZAN_SESSION_STORAGE_KEY]: getAdzanSessionState()
    });
  } catch (error) {
    console.error('Error persisting adzan session state:', error);
  }
}

async function hasPageAccess() {
  try {
    return await browser.permissions.contains(PAGE_ACCESS_PERMISSION);
  } catch (error) {
    return false;
  }
}

const PAUSE_MEDIA_CODE = `
  (function() {
    let pausedCount = 0;
    document.querySelectorAll('video, audio').forEach((media) => {
      if (!media.paused) {
        media.pause();
        media.dataset.adzanPaused = 'true';
        pausedCount++;
      }
    });
    return pausedCount;
  })();
`;

const RESUME_MEDIA_CODE = `
  (function() {
    let resumedCount = 0;
    document.querySelectorAll('video, audio').forEach((media) => {
      if (media.dataset.adzanPaused === 'true') {
        const playPromise = media.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
        delete media.dataset.adzanPaused;
        resumedCount++;
      }
    });
    return resumedCount;
  })();
`;

// Pause and mute only the tabs that are actually playing sound.
async function pauseAudibleTabs() {
  const canInject = await hasPageAccess();
  const tabs = await browser.tabs.query({ audible: true });

  for (const tab of tabs) {
    try {
      if (canInject) {
        const results = await browser.tabs.executeScript(tab.id, {
          code: PAUSE_MEDIA_CODE,
          allFrames: true
        });
        const pausedCount = Array.isArray(results)
          ? results.reduce((sum, count) => sum + (typeof count === 'number' ? count : 0), 0)
          : 0;
        if (pausedCount > 0) {
          pausedTabs.push(tab.id);
        }
      }
    } catch (tabError) {
      // Privileged pages (about:, addons.mozilla.org, ...) can't be scripted;
      // muting below still works for them.
    }

    try {
      if (!tab.mutedInfo || !tab.mutedInfo.muted) {
        await browser.tabs.update(tab.id, { muted: true });
        mutedTabs.push(tab.id);
      }
    } catch (tabError) {
      // Tab may have closed meanwhile.
    }
  }
}

// Play adzan by opening the dedicated player tab.
async function playAdzanSound(muteTabs = false, adzanVolume = 100, prayerName = '', enableDoa = false) {
  try {
    // Set the sentinel first so checkNextPrayer can't start a second adzan
    // while we await tab creation.
    adzanTabId = ADZAN_TAB_PENDING;
    adzanStartTime = Date.now();
    mutedTabs = [];
    pausedTabs = [];
    adzanTotalDuration = 0;
    await persistAdzanSessionState();

    browser.alarms.clear(UNMUTE_ALARM);

    if (muteTabs) {
      try {
        await pauseAudibleTabs();
      } catch (pauseError) {
        console.error('Error pausing media in tabs:', pauseError);
      }
      await persistAdzanSessionState();
    }

    const params = new URLSearchParams({
      volume: String(adzanVolume === undefined ? 100 : adzanVolume),
      prayer: prayerName,
      enableDoa: String(enableDoa)
    });
    const adzanPlayerUrl = `${browser.runtime.getURL('adzan-player.html')}?${params.toString()}`;

    try {
      const tab = await browser.tabs.create({ url: adzanPlayerUrl, active: true });
      adzanTabId = tab.id;
      await persistAdzanSessionState();
    } catch (tabCreateError) {
      // No browser window open: use a popup window instead.
      const createdWindow = await browser.windows.create({ url: adzanPlayerUrl, type: 'popup' });
      if (createdWindow && createdWindow.tabs && createdWindow.tabs.length > 0) {
        adzanTabId = createdWindow.tabs[0].id;
        await persistAdzanSessionState();
      } else {
        throw tabCreateError;
      }
    }
  } catch (error) {
    console.error('Error playing adzan sound:', error);
    clearAdzanPlaybackState();
    await persistAdzanSessionState();
    await unpauseMediaAndUnmuteTabs();
  }
}

async function stopAdzan() {
  try {
    await restoreAdzanSessionState();
    const tabToClose = adzanTabId;

    // Clear state first so the tabs.onRemoved listener (which also fires when
    // we close the tab ourselves) doesn't run the cleanup a second time.
    clearAdzanPlaybackState();
    await persistAdzanSessionState();

    browser.alarms.clear(UNMUTE_ALARM);

    if (tabToClose !== null && tabToClose !== ADZAN_TAB_PENDING) {
      try {
        await browser.tabs.remove(tabToClose);
      } catch (tabError) {
        // Already closed.
      }
    }

    if (adzanNotificationId) {
      browser.notifications.clear(adzanNotificationId);
      adzanNotificationId = null;
    }

    await unpauseMediaAndUnmuteTabs();
  } catch (error) {
    console.error('Error stopping adzan:', error);
  }
}

// ---------------------------------------------------------------------------
// Messages from the popup, options page and adzan player

async function handleAdzanFinished() {
  await restoreAdzanSessionState();
  const tabToClose = adzanTabId;
  clearAdzanPlaybackState();
  await persistAdzanSessionState();

  if (tabToClose !== null && tabToClose !== ADZAN_TAB_PENDING) {
    browser.tabs.remove(tabToClose).catch(() => {});
  }
  scheduleUnmuteAlarm();
}

async function handleAdzanStarted(duration) {
  adzanTotalDuration = Number.isFinite(duration) ? duration : 0;
  adzanStartTime = Date.now();
  await persistAdzanSessionState();
}

async function getAdzanStatus() {
  await restoreAdzanSessionState();
  return {
    isPlaying: adzanTabId !== null,
    startTime: adzanStartTime,
    tabId: adzanTabId,
    totalDuration: adzanTotalDuration
  };
}

// Only extension pages can message us (there are no content scripts and no
// externally_connectable), but check the sender anyway. Return a promise only
// for messages that expect a reply so other listeners are not blocked.
browser.runtime.onMessage.addListener((message, sender) => {
  if (!message || typeof message.type !== 'string' || sender.id !== browser.runtime.id) {
    return undefined;
  }

  switch (message.type) {
    case 'adzanFinished':
      handleAdzanFinished();
      return undefined;
    case 'adzanStarted':
      handleAdzanStarted(Number(message.duration));
      return undefined;
    case 'getAdzanStatus':
      return getAdzanStatus();
    case 'stopAdzan':
      stopAdzan();
      return undefined;
    case 'updatePrayerTimes':
      updatePrayerTimes(true);
      return undefined;
    case 'forceUpdatePrayerTimes':
      return updatePrayerTimes(true).then((prayerTimes) => ({ prayerTimes }));
    default:
      return undefined;
  }
});

// Detect the adzan tab being closed by the user. This is reliable, unlike
// beforeunload messages from the page.
browser.tabs.onRemoved.addListener(async (tabId) => {
  await restoreAdzanSessionState();
  if (tabId === adzanTabId) {
    clearAdzanPlaybackState();
    await persistAdzanSessionState();
    scheduleUnmuteAlarm();
  }
});

// Re-render the badge as soon as the zone or badge setting changes.
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.enableBadge || changes.prayerTimes)) {
    browser.storage.local.get('prayerTimes').then((result) => updateBadgeText(result.prayerTimes));
  }
});

// ---------------------------------------------------------------------------
// Resuming media

async function unpauseMediaAndUnmuteTabs() {
  try {
    await restoreAdzanSessionState();

    if (pausedTabs.length > 0 && await hasPageAccess()) {
      for (const tabId of pausedTabs) {
        try {
          await browser.tabs.executeScript(tabId, { allFrames: true, code: RESUME_MEDIA_CODE });
        } catch (tabError) {
          // Tab closed or navigated away.
        }
      }
    }

    for (const tabId of mutedTabs) {
      try {
        await browser.tabs.update(tabId, { muted: false });
      } catch (tabError) {
        // Tab closed.
      }
    }

    pausedTabs = [];
    mutedTabs = [];
    await persistAdzanSessionState();
  } catch (error) {
    console.error('Error unpausing media and unmuting tabs:', error);
  }
}

// Alarms survive this page being suspended; setTimeout would not.
function scheduleUnmuteAlarm() {
  browser.alarms.create(UNMUTE_ALARM, { delayInMinutes: 10 / 60 });
}

// ---------------------------------------------------------------------------
// Start-up

let initializing = null;
function initializeBackground() {
  if (!initializing) {
    initializing = (async () => {
      try {
        await restoreAdzanSessionState();
        ensureAlarms();
        await updatePrayerTimes();
        await checkMinuteWarnings();
        await checkNextPrayer();
      } catch (error) {
        console.error('Error initializing background:', error);
      } finally {
        initializing = null;
      }
    })();
  }
  return initializing;
}

browser.runtime.onInstalled.addListener(() => initializeBackground());
browser.runtime.onStartup.addListener(() => initializeBackground());
initializeBackground();
