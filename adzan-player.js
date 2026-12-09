// Adzan Player Script
let audio = null;
let audioContext = null;
let sourceNode = null;
let gainNode = null;
let audioDuration = 0;
let startTime = null;
let countdownInterval = null;
let hasNotifiedFinish = false; // Prevents double adzanFinished messages
let isStopped = false;         // True once playback is intentionally ended/stopped
let isPlaybackPhase = false;   // True only while audio should actively be playing
let playbackWatchdog = null;   // Interval that recovers playback after minimize/hidden

// Parse URL parameters
const urlParams = new URLSearchParams(window.location.search);
// Volume is a percentage from 0 to 600 (the options slider). 100% = normal
// loudness, anything above uses Web Audio to boost. 0 must stay 0 (muted).
const MAX_VOLUME_PERCENT = 600;
const parsedVolume = Number.parseInt(urlParams.get('volume'), 10);
const adzanVolume = Number.isFinite(parsedVolume)
  ? Math.min(MAX_VOLUME_PERCENT, Math.max(0, parsedVolume))
  : 100;
const volumeMultiplier = adzanVolume / 100;
const prayerName = urlParams.get('prayer') || 'Prayer';
const enableDoa = urlParams.get('enableDoa') === 'true';

const normalizedPrayerName = PrayerReminders.normalizePrayerName(prayerName);
let currentReminderId = null;

async function showRandomReminder() {
  const storageKey = 'lastPrayerReminderIds';
  const result = await browser.storage.local.get(storageKey);
  const previousByPrayer = result[storageKey] || {};
  const excludedId = currentReminderId || previousByPrayer[normalizedPrayerName];
  const reminder = PrayerReminders.pick(normalizedPrayerName, excludedId);

  currentReminderId = reminder.id;
  document.getElementById('reminder-prayer-name').textContent = normalizedPrayerName;
  document.getElementById('reminder-text').textContent = reminder.text;
  const sourceLink = document.getElementById('reminder-source');
  sourceLink.textContent = reminder.source;
  sourceLink.href = reminder.url;

  await browser.storage.local.set({
    [storageKey]: { ...previousByPrayer, [normalizedPrayerName]: reminder.id }
  });
}

document.getElementById('next-reminder').addEventListener('click', () => {
  showRandomReminder().catch((error) => console.error('Error changing prayer reminder:', error));
});

showRandomReminder().catch((error) => {
  console.error('Error loading prayer reminder:', error);
  document.getElementById('reminder-text').textContent = 'Dirikanlah solat pada waktunya.';
  const sourceLink = document.getElementById('reminder-source');
  sourceLink.textContent = 'Al-Quran, Surah an-Nisa’ 4:103';
  sourceLink.href = 'https://quran.com/4/103';
});

// Update UI with prayer name
document.getElementById('prayer-name').textContent = `Solat ${normalizedPrayerName}`;

async function applyThemeFromStorage() {
  try {
    const result = await browser.storage.local.get(['darkMode', 'appTheme']);
    const darkMode = result.darkMode === true;
    const appTheme = result.appTheme || 'classic';
    
    document.body.classList.remove('theme-classic', 'theme-ramadhan', 'theme-raya');
    document.body.classList.add(`theme-${appTheme}`);
    document.body.classList.toggle('dark-mode', darkMode);
  } catch (error) {
    console.error('Error applying theme in adzan player:', error);
  }
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.darkMode) {
      document.body.classList.toggle('dark-mode', changes.darkMode.newValue === true);
    }
    
    if (changes.appTheme) {
      const appTheme = changes.appTheme.newValue || 'classic';
      document.body.classList.remove('theme-classic', 'theme-ramadhan', 'theme-raya');
      document.body.classList.add(`theme-${appTheme}`);
    }
  }
});

applyThemeFromStorage();

// --- Playback resilience -------------------------------------------------
// When the browser window is minimized (or the player tab is hidden), the
// browser suspends the tab's AudioContext and pauses its media. Previously
// the adzan would silently freeze and only resume when the window was
// restored — by which time the prayer time had already passed. These helpers
// proactively resume playback so the adzan keeps playing while hidden.

// Resume the AudioContext and the audio element if the browser suspended
// them while the tab was hidden.
async function resumePlaybackIfNeeded() {
  if (isStopped || !isPlaybackPhase || !audio) {
    return;
  }

  try {
    if (audioContext && audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    if (audio.paused && !audio.ended) {
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        await playPromise.catch((e) => console.warn('Resume play failed:', e));
      }
    }
  } catch (error) {
    console.warn('Error resuming playback:', error);
  }
}

// Watchdog: poll regularly so playback recovers even when no visibility
// event fires (some browsers don't emit one on minimize).
function startPlaybackWatchdog() {
  stopPlaybackWatchdog();
  playbackWatchdog = setInterval(resumePlaybackIfNeeded, 1000);
}

function stopPlaybackWatchdog() {
  if (playbackWatchdog) {
    clearInterval(playbackWatchdog);
    playbackWatchdog = null;
  }
}

// Resume immediately when the tab becomes visible again, in addition to the
// watchdog above.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    resumePlaybackIfNeeded();
  }
});

// Initialize and play adzan
async function playAdzan() {
  try {
    // Get custom audio file from storage
    const result = await browser.storage.local.get(['adzanFileData']);

    if (!result.adzanFileData) {
      document.getElementById('status').textContent = 'No adzan file uploaded';
      setTimeout(() => {
        window.close();
      }, 3000);
      return;
    }

    // Create audio element from base64 data
    audio = new Audio(result.adzanFileData);
    audio.preload = 'auto';

    // Set volume, boosting with Web Audio above 100%
    if (volumeMultiplier > 1.0) {
      // Use Web Audio API for volume boosting
      if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }

      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      sourceNode = audioContext.createMediaElementSource(audio);
      gainNode = audioContext.createGain();

      gainNode.gain.value = volumeMultiplier;

      sourceNode.connect(gainNode);
      gainNode.connect(audioContext.destination);

      audio.volume = 1.0;
      document.getElementById('volume-info').textContent = `Volume: ${adzanVolume}% (Boosted)`;
    } else {
      audio.volume = volumeMultiplier;
      document.getElementById('volume-info').textContent = `Volume: ${adzanVolume}%`;
    }

    // Handle audio end
    audio.addEventListener('ended', onAdzanEnded);

    // Handle audio error
    audio.addEventListener('error', onAdzanError);

    // Wait for metadata to load before playing
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        console.warn('Metadata load timeout, trying to play anyway');
        resolve();
      }, 5000);

      audio.addEventListener('loadedmetadata', () => {
        clearTimeout(timeout);
        audioDuration = audio.duration;
        console.log('Audio duration:', audioDuration);
        resolve();
      });

      audio.addEventListener('error', (e) => {
        clearTimeout(timeout);
        reject(e);
      });

      // Explicitly load the audio
      audio.load();
    });

    // Add 5-second respect mode delay before playing adzan.
    // Use a wall-clock deadline rather than chained setTimeout calls so the
    // delay stays accurate even if timers are throttled while minimized.
    console.log('Respect mode: Waiting 5 seconds before playing adzan...');
    document.getElementById('status').textContent = '🤲 Respect Mode - Preparing...';

    const respectDeadline = Date.now() + 5000;
    while (!isStopped) {
      const secondsLeft = Math.ceil((respectDeadline - Date.now()) / 1000);
      if (secondsLeft <= 0) {
        break;
      }
      document.getElementById('countdown').textContent = `00:0${Math.min(5, secondsLeft)}`;
      await new Promise(resolve => setTimeout(resolve, 250));
    }

    if (isStopped) {
      return;
    }

    // Mark that we are now in the active playback phase so the resilience
    // helpers (visibilitychange + watchdog) know to keep audio running.
    isPlaybackPhase = true;

    // Play audio
    console.log('Attempting to play audio...');
    await audio.play();
    console.log('Audio playing successfully');
    startTime = Date.now();

    document.getElementById('status').textContent = '🔊 Playing Adzan';

    // Notify background script that adzan started with duration
    browser.runtime.sendMessage({
      type: 'adzanStarted',
      duration: audioDuration
    });

    // Start countdown after audio starts playing
    startCountdown();

    // Keep playback alive even if the window gets minimized/hidden.
    startPlaybackWatchdog();

  } catch (error) {
    console.error('Error playing adzan:', error);
    document.getElementById('status').textContent = 'Error: ' + error.message;

    notifyFinished();

    setTimeout(() => {
      window.close();
    }, 3000);
  }
}

// --- Named event handlers so they can be removed to prevent stacking ---

function onAdzanEnded() {
  console.log('Adzan audio ended');

  if (countdownInterval) {
    clearInterval(countdownInterval);
  }

  // Play doa after adzan if enabled
  if (enableDoa) {
    playDoa();
  } else {
    console.log('Doa playback disabled');
    completeAndClose();
  }
}

function onAdzanError(error) {
  console.error('Audio error:', error);
  document.getElementById('status').textContent = 'Error playing adzan';
  notifyFinished();
  setTimeout(() => { window.close(); }, 3000);
}

// Helper: notify background that adzan/doa is finished (only once)
function notifyFinished() {
  if (!hasNotifiedFinish) {
    hasNotifiedFinish = true;
    browser.runtime.sendMessage({ type: 'adzanFinished' }).catch(() => { });
  }
}

// Helper: show completion state and close tab
function completeAndClose() {
  isStopped = true;
  isPlaybackPhase = false;
  stopPlaybackWatchdog();
  document.getElementById('status').textContent = 'Completed';
  document.getElementById('countdown').textContent = '00:00';
  notifyFinished();
  setTimeout(() => { window.close(); }, 3000);
}

// Start countdown timer
function startCountdown() {
  countdownInterval = setInterval(() => {
    if (!audio || audio.paused) {
      clearInterval(countdownInterval);
      return;
    }

    // Use audio.duration directly if audioDuration is not set or is 0
    const duration = audioDuration > 0 ? audioDuration : audio.duration;
    const currentTime = audio.currentTime;
    const remaining = duration - currentTime;

    if (remaining <= 0 || isNaN(remaining)) {
      document.getElementById('countdown').textContent = '00:00';
      clearInterval(countdownInterval);
      return;
    }

    const minutes = Math.floor(remaining / 60);
    const seconds = Math.floor(remaining % 60);

    document.getElementById('countdown').textContent =
      `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, 1000);
}

// Stop button handler
document.getElementById('stop-button').addEventListener('click', () => {
  stopAdzan();
});

// Stop adzan function
function stopAdzan() {
  isStopped = true;
  isPlaybackPhase = false;
  stopPlaybackWatchdog();

  if (countdownInterval) {
    clearInterval(countdownInterval);
  }

  if (audio) {
    // Remove listeners before pausing to avoid triggering ended/error handlers
    audio.removeEventListener('ended', onAdzanEnded);
    audio.removeEventListener('ended', onDoaEnded);
    audio.removeEventListener('error', onAdzanError);
    audio.removeEventListener('error', onDoaError);
    audio.pause();
    audio = null;
  }

  if (audioContext) {
    audioContext.close().catch(() => { });
    audioContext = null;
    sourceNode = null;
    gainNode = null;
  }

  document.getElementById('status').textContent = 'Adzan stopped';
  document.getElementById('countdown').textContent = '00:00';

  notifyFinished();

  // Close tab
  setTimeout(() => {
    window.close();
  }, 1000);
}

// Handle tab close — use a flag so we don't double-notify.
window.addEventListener('beforeunload', () => {
  notifyFinished();
});

// Play doa after adzan
async function playDoa() {
  try {
    console.log('Starting doa playback...');
    // Pause the resilience helpers while we swap the audio element so the
    // watchdog doesn't try to play a half-initialized doa source.
    isPlaybackPhase = false;
    document.getElementById('status').textContent = '🤲 Playing Doa';
    document.getElementById('prayer-name').textContent = 'Doa Selepas Azan';

    // Get custom doa file from storage
    const result = await browser.storage.local.get(['doaFileData']);

    if (!result.doaFileData) {
      console.log('No doa file uploaded, skipping');
      completeAndClose();
      return;
    }

    // Remove stale event listeners from previous audio to prevent double-fire
    if (audio) {
      audio.removeEventListener('ended', onAdzanEnded);
      audio.removeEventListener('error', onAdzanError);
    }

    // Change the audio source to doa
    if (sourceNode) {
      // If we're using Web Audio API, we need to disconnect and create new audio element
      sourceNode.disconnect();
      if (gainNode) {
        gainNode.disconnect();
      }

      // Create new audio element for doa from base64 data
      audio = new Audio(result.doaFileData);
      audio.preload = 'auto';

      // Recreate the audio graph with new source
      sourceNode = audioContext.createMediaElementSource(audio);
      gainNode = audioContext.createGain();
      gainNode.gain.value = volumeMultiplier;

      sourceNode.connect(gainNode);
      gainNode.connect(audioContext.destination);

      audio.volume = 1.0;
    } else {
      // Not using Web Audio API, just change the src to base64 data
      audio.src = result.doaFileData;
      audio.load();
    }

    // Use named handlers so they can be removed later if needed
    audio.addEventListener('ended', onDoaEnded);
    audio.addEventListener('error', onDoaError);

    // Wait for metadata to load WITH a timeout (prevents hanging forever)
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        console.warn('Doa metadata load timeout, trying to play anyway');
        resolve();
      }, 5000);

      audio.addEventListener('loadedmetadata', () => {
        clearTimeout(timeout);
        audioDuration = audio.duration;
        console.log('Doa duration:', audioDuration);
        resolve();
      });

      audio.addEventListener('error', (e) => {
        clearTimeout(timeout);
        reject(e);
      });
    });

    // Play doa
    await audio.play();

    // Re-enter the active playback phase now that the doa source is live.
    isPlaybackPhase = true;

    // Notify background script that doa started with duration
    browser.runtime.sendMessage({
      type: 'adzanStarted',
      duration: audioDuration
    });

    // Start countdown for doa
    startCountdown();

    // Keep doa playback alive while minimized/hidden too.
    startPlaybackWatchdog();

  } catch (error) {
    console.error('Error playing doa:', error);
    document.getElementById('status').textContent = 'Error: ' + error.message;

    // Clean up audio context on error
    if (audioContext) {
      audioContext.close().catch(() => { });
      audioContext = null;
      sourceNode = null;
      gainNode = null;
    }

    notifyFinished();

    setTimeout(() => {
      window.close();
    }, 3000);
  }
}

// Named doa event handlers (prevents stacking with adzan handlers)
function onDoaEnded() {
  console.log('Doa finished');
  completeAndClose();
}

function onDoaError(error) {
  console.error('Doa audio error:', error);
  document.getElementById('status').textContent = 'Error playing doa';
  notifyFinished();
  setTimeout(() => { window.close(); }, 3000);
}

// Start playing when page loads
window.addEventListener('load', () => {
  applyThemeFromStorage();
  playAdzan();
});
