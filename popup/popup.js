// Prayer times popup script

document.addEventListener('DOMContentLoaded', function() {
  let resolvedIslamicDate = null;
  let prayerCountdownInterval = null;
  let currentPrayerTimes = null;

  // Load theme
  loadTheme();
  
  // Get DOM elements
  const subuhTimeElement = document.getElementById('subuh-time');
  const zohorTimeElement = document.getElementById('zohor-time');
  const asarTimeElement = document.getElementById('asar-time');
  const maghribTimeElement = document.getElementById('maghrib-time');
  const ishaTimeElement = document.getElementById('isha-time');
  const nextPrayerNameElement = document.getElementById('next-prayer-name');
  const nextPrayerTimeElement = document.getElementById('next-prayer-time');
  const countdownElement = document.getElementById('countdown');
  const refreshButton = document.getElementById('refresh-btn');
  const settingsButton = document.getElementById('settings-btn');
  const warningElement = document.getElementById('warning-message');
  const currentTimeElement = document.getElementById('current-time');
  const dayNameElement = document.getElementById('day-name');
  const dateValueElement = document.getElementById('date-value');
  const hijriDateElement = document.getElementById('hijri-date');
  const welcomeMessageElement = document.getElementById('welcome-message');

  // Update clock every second
  updateClock();
  setInterval(updateClock, 1000);
  IslamicCalendar.resolveDate().then((hijri) => {
    resolvedIslamicDate = hijri;
    updateClock();
  }).catch((error) => console.error('Error resolving Islamic date:', error));

  // Check adzan status
  checkAdzanStatus();
  setInterval(checkAdzanStatus, 1000);

  // Refresh button event listener
  refreshButton.addEventListener('click', function() {
    forceRefreshPrayerTimes();
  });
  
  // Settings button event listener
  settingsButton.addEventListener('click', function() {
    browser.runtime.openOptionsPage();
  });
  
  // Theme toggle button event listener
  const themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function() {
      toggleTheme();
    });
  }

  // Display prayer times and start the countdown
  function displayPrayerTimes(times) {
    subuhTimeElement.textContent = times.subuh || '--:--';
    zohorTimeElement.textContent = times.zohor || '--:--';
    asarTimeElement.textContent = times.asar || '--:--';
    maghribTimeElement.textContent = times.maghrib || '--:--';
    ishaTimeElement.textContent = times.isha || '--:--';

    currentPrayerTimes = times;
    updateNextPrayerDisplay();

    // Recalculate every 15 seconds so the "next prayer" moves on by itself
    // when a prayer time passes while the popup is open.
    if (prayerCountdownInterval) {
      clearInterval(prayerCountdownInterval);
    }
    prayerCountdownInterval = setInterval(updateNextPrayerDisplay, 15000);
  }

  function showPrayerTimesError() {
    subuhTimeElement.textContent = 'Error';
    zohorTimeElement.textContent = 'Error';
    asarTimeElement.textContent = 'Error';
    maghribTimeElement.textContent = 'Error';
    ishaTimeElement.textContent = 'Error';
    nextPrayerNameElement.textContent = 'Error';
    nextPrayerTimeElement.textContent = '--:--';
    countdownElement.textContent = '--:--';
  }

  function showLoading() {
    subuhTimeElement.textContent = 'Loading...';
    zohorTimeElement.textContent = 'Loading...';
    asarTimeElement.textContent = 'Loading...';
    maghribTimeElement.textContent = 'Loading...';
    ishaTimeElement.textContent = 'Loading...';
  }

  // Ask the background page to fetch fresh times. It keeps the last good
  // data if the fetch fails, so whatever comes back is for the right zone.
  async function requestPrayerTimesFromBackground() {
    try {
      const response = await browser.runtime.sendMessage({ type: 'forceUpdatePrayerTimes' });
      if (response && response.prayerTimes) {
        displayPrayerTimes(response.prayerTimes);
        return;
      }
    } catch (error) {
      console.error('Error requesting prayer times from background:', error);
    }
    await fetchPrayerTimesFromAPI();
  }

  // Force refresh prayer times from API via background script
  async function forceRefreshPrayerTimes() {
    showLoading();
    await requestPrayerTimesFromBackground();
  }

  // Show stored times if they are current, otherwise fetch new ones
  async function updatePrayerTimes() {
    try {
      const result = await browser.storage.local.get(['prayerTimes', 'selectedLocation', 'lastUpdated']);
      const location = PrayerTimesCalculator.normalizeLocation(result.selectedLocation);
      document.getElementById('location-code').textContent = `(${location.toUpperCase()})`;

      if (!PrayerTimesCalculator.isStale(result.prayerTimes, result.lastUpdated, location)) {
        displayPrayerTimes(result.prayerTimes);
        return;
      }

      showLoading();
      await requestPrayerTimesFromBackground();
    } catch (error) {
      console.error('Error retrieving prayer times from storage:', error);
      await fetchPrayerTimesFromAPI();
    }
  }

  // Last resort if the background page did not answer: fetch directly for
  // the selected zone and store it the same way the background page does.
  async function fetchPrayerTimesFromAPI() {
    try {
      const { selectedLocation } = await browser.storage.local.get('selectedLocation');
      const prayerTimes = await PrayerTimesCalculator.getPrayerTimes(selectedLocation);
      displayPrayerTimes(prayerTimes);
      await browser.storage.local.set({
        prayerTimes,
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error fetching prayer times from API:', error);
      // Fall back to whatever was stored last (possibly yesterday's times),
      // which is better than showing nothing.
      const { prayerTimes } = await browser.storage.local.get('prayerTimes').catch(() => ({}));
      if (prayerTimes) {
        displayPrayerTimes(prayerTimes);
      } else {
        showPrayerTimesError();
      }
    }
  }

  // Update next prayer name, time, countdown and the 5-minute warning
  function updateNextPrayerDisplay() {
    const nextPrayerInfo = currentPrayerTimes ? PrayerTimesCalculator.getNextPrayer(currentPrayerTimes) : null;
    if (!nextPrayerInfo) {
      nextPrayerNameElement.textContent = '--';
      nextPrayerTimeElement.textContent = '--:--';
      countdownElement.textContent = '--:--';
      warningElement.style.display = 'none';
      return;
    }

    nextPrayerNameElement.textContent = nextPrayerInfo.name;
    nextPrayerTimeElement.textContent = nextPrayerInfo.time;

    const remaining = nextPrayerInfo.totalMinutes;
    if (remaining > 0 && remaining <= 5) {
      warningElement.textContent = `⚠️ ${nextPrayerInfo.name} prayer in ${remaining} minute${remaining > 1 ? 's' : ''}!`;
      warningElement.style.display = 'block';
    } else {
      warningElement.style.display = 'none';
    }

    countdownElement.textContent =
      `${String(nextPrayerInfo.hours).padStart(2, '0')}:${String(nextPrayerInfo.minutes).padStart(2, '0')}`;
  }

  // Update clock display in 12-hour format
  function updateClock() {
    const now = new Date();
    
    // Update time in 12-hour format
    let hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    hours = hours % 12;
    hours = hours ? hours : 12; // Convert 0 to 12
    const formattedHours = hours.toString().padStart(2, '0');
    
    // Update the clock element with separate time and ampm elements
    const timeSpan = document.createElement('span');
    timeSpan.className = 'time';
    timeSpan.textContent = `${formattedHours}:${minutes}:${seconds}`;
    const ampmSpan = document.createElement('span');
    ampmSpan.className = 'ampm';
    ampmSpan.textContent = ampm;
    currentTimeElement.replaceChildren(timeSpan, ' ', ampmSpan);
    
    // Update date
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    
    dayNameElement.textContent = days[now.getDay()];
    dateValueElement.textContent = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;

    try {
      const hijri = resolvedIslamicDate || IslamicCalendar.getDate(now);
      hijriDateElement.textContent = IslamicCalendar.formatDate(hijri);
      welcomeMessageElement.textContent = `Salam ${hijri.monthName}`;
    } catch (error) {
      hijriDateElement.textContent = '';
      welcomeMessageElement.textContent = 'Assalamualaikum';
      console.error('Error formatting Islamic date:', error);
    }
  }
  
  // Check adzan status and update countdown
  async function checkAdzanStatus() {
    try {
      const response = await browser.runtime.sendMessage({ type: 'getAdzanStatus' });
      
      const adzanStatusElement = document.getElementById('adzan-status');
      const adzanCountdownElement = document.getElementById('adzan-countdown');
      
      if (response && response.isPlaying && response.startTime) {
        // Show adzan status
        adzanStatusElement.style.display = 'block';
        
        // Calculate remaining time using actual duration from adzan player
        const elapsed = (Date.now() - response.startTime) / 1000; // seconds
        const totalDuration = response.totalDuration || 300; // Use actual duration or fallback to 5 minutes
        const remaining = Math.max(0, totalDuration - elapsed);
        
        const minutes = Math.floor(remaining / 60);
        const seconds = Math.floor(remaining % 60);
        
        adzanCountdownElement.textContent = 
          `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      } else {
        // Hide adzan status and refresh prayer times after adzan finishes
        if (adzanStatusElement.style.display === 'block') {
          // Adzan just finished, refresh the prayer times display
          updatePrayerTimes();
        }
        adzanStatusElement.style.display = 'none';
      }
    } catch (error) {
      console.error('Error checking adzan status:', error);
    }
  }
  
  // Stop adzan button handler
  document.getElementById('stop-adzan-btn').addEventListener('click', function() {
    browser.runtime.sendMessage({ type: 'stopAdzan' });
    document.getElementById('adzan-status').style.display = 'none';
  });

  // Let the storage listener below refresh this view
  window.onPrayerTimesChanged = displayPrayerTimes;

  // Initial update
  updatePrayerTimes();
});

// Listen for storage changes to sync theme across pages
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.darkMode) {
      const darkMode = changes.darkMode.newValue;
      if (darkMode) {
        document.body.classList.add('dark-mode');
        document.getElementById('theme-icon').textContent = '☀️';
      } else {
        document.body.classList.remove('dark-mode');
        document.getElementById('theme-icon').textContent = '🌙';
      }
    }
    
    if (changes.appTheme) {
      const appTheme = changes.appTheme.newValue || 'classic';
      document.body.classList.remove('theme-classic', 'theme-ramadhan', 'theme-raya');
      document.body.classList.add(`theme-${appTheme}`);
    }
    
    // Auto-update popup when prayer times are updated in the background
    if (changes.prayerTimes && changes.prayerTimes.newValue && typeof window.onPrayerTimesChanged === 'function') {
      window.onPrayerTimesChanged(changes.prayerTimes.newValue);
    }
  }
});

// Load theme from storage
async function loadTheme() {
  try {
    const result = await browser.storage.local.get(['darkMode', 'appTheme']);
    const darkMode = result.darkMode || false;
    const appTheme = result.appTheme || 'classic';
    
    document.body.classList.remove('theme-classic', 'theme-ramadhan', 'theme-raya');
    document.body.classList.add(`theme-${appTheme}`);
    
    if (darkMode) {
      document.body.classList.add('dark-mode');
      document.getElementById('theme-icon').textContent = '☀️';
    } else {
      document.body.classList.remove('dark-mode');
      document.getElementById('theme-icon').textContent = '🌙';
    }
  } catch (error) {
    console.error('Error loading theme:', error);
  }
}

// Toggle theme
async function toggleTheme() {
  try {
    const isDarkMode = document.body.classList.toggle('dark-mode');
    
    // Update icon
    const themeIcon = document.getElementById('theme-icon');
    themeIcon.textContent = isDarkMode ? '☀️' : '🌙';
    
    // Save preference
    await browser.storage.local.set({ darkMode: isDarkMode });
  } catch (error) {
    console.error('Error toggling theme:', error);
  }
}
