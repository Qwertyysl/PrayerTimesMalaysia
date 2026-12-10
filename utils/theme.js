/**
 * Theme selection shared by the popup, adzan player and settings page.
 *
 * Settings in storage:
 *   appTheme: 'auto' (default) | 'classic' | 'ramadhan' | 'raya'
 *   darkMode: true | false (unset = follow the system setting)
 *
 * 'auto' uses the Ramadan theme during Ramadan and the Raya theme during
 * Syawal, and the plain theme the rest of the year. Each season has a light
 * and a dark variant, chosen by darkMode.
 */
(function(global) {
  'use strict';

  const VARIANTS = {
    biasa: { light: 'biasa-terang', dark: 'biasa-gelap' },
    ramadhan: { light: 'ramadan-siang', dark: 'ramadan-malam' },
    raya: { light: 'raya-ketupat', dark: 'raya-songket' }
  };

  function currentHijri() {
    try {
      return global.IslamicCalendar ? global.IslamicCalendar.getDate() : null;
    } catch (error) {
      return null;
    }
  }

  function seasonFor(appTheme, hijri) {
    if (appTheme === 'ramadhan' || appTheme === 'raya') {
      return appTheme;
    }
    if (appTheme === 'classic' || appTheme === 'biasa') {
      return 'biasa';
    }
    if (hijri && hijri.month === 9) {
      return 'ramadhan';
    }
    if (hijri && hijri.month === 10) {
      return 'raya';
    }
    return 'biasa';
  }

  function prefersDark() {
    return Boolean(global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function resolve(settings, hijri) {
    const season = seasonFor(settings.appTheme || 'auto', hijri);
    const dark = typeof settings.darkMode === 'boolean' ? settings.darkMode : prefersDark();
    return { season, dark, key: VARIANTS[season][dark ? 'dark' : 'light'] };
  }

  async function apply(hijri) {
    const settings = await browser.storage.local.get(['appTheme', 'darkMode']);
    const theme = resolve(settings, hijri || currentHijri());
    document.documentElement.dataset.theme = theme.key;
    document.documentElement.dataset.season = theme.season;
    return theme;
  }

  // Re-apply when the theme changes on another page; calls back with the theme.
  function watch(callback, getHijri) {
    browser.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.appTheme || changes.darkMode)) {
        apply(getHijri ? getHijri() : null).then((theme) => callback && callback(theme));
      }
    });
  }

  global.AppTheme = { VARIANTS, seasonFor, resolve, apply, watch };
})(typeof globalThis !== 'undefined' ? globalThis : window);
