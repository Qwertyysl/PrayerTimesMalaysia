# Prayer Times Malaysia - Firefox Extension

A Firefox extension that displays accurate Islamic prayer times for **all Malaysian locations** using the official JAKIM API with **custom adzan and doa support**.

## ✨ Key Features

### 🕌 Prayer Times
- **All Malaysian Locations**: Support for all JAKIM zones across Malaysia
- **Dynamic Location Selection**: Choose from 50+ zones covering all states
- **Default Location**: TRG01 (Kuala Terengganu, Marang)
- **Real-time Updates**: Prayer times update hourly for accuracy
- **12-Hour Format**: Easy-to-read time display
- **Next Prayer Badge**: Shows next prayer (SBH/ZHR/ASR/MGR/ISA) on extension icon
- **Location Code Display**: Shows selected zone in popup (e.g., TRG01)

### 🔊 Custom Audio
- **Upload Your Own Adzan**: Use any audio file for adzan
- **Upload Your Own Doa**: Use any audio file for doa after adzan
- **Optional Doa Playback**: Enable/disable doa with checkbox
- **Volume Control**: 100% is normal loudness; up to 600% with Web Audio API boost
- **Base64 Storage**: Audio files stored securely in browser storage

### 🔔 Notifications
- **Prayer Time Alerts**: Desktop notifications when prayer time arrives
- **Multiple Warnings**: 5, 4, 3, 2, and 1-minute advance notifications
- **Customizable**: Enable/disable notifications and adzan audio separately

### 🎵 Audio Playback
- **Dedicated Player Tab**: Reliable audio playback in separate tab
- **Prayer Reminders**: 30 sourced Quran/hadith reminders for each prayer, shown one at a time
- **No Immediate Repeats**: Random reminders avoid repeating the last item for the same prayer
- **Media Pause**: Automatically pauses videos/music during adzan
- **Auto-Resume**: Media resumes after adzan/doa finishes
- **Stop Button**: Manual control to stop adzan anytime
- **Countdown Timer**: Real-time countdown display during playback

## ⚠️ A Note on Built-in Audio

### Why is there no built-in Adzan sound?

To comply with Mozilla's add-on policies and navigate technical limitations, this extension does not include pre-packaged audio files. This approach ensures the extension remains compliant and lightweight. Instead, it empowers users with the flexibility to upload their own preferred Adzan and Doa audio, giving you full control over the experience.

## 📥 Installation

### Method 1: From XPI File (Recommended)
1. Open Firefox
2. Go to `about:addons`
3. Click gear icon → "Install Add-on From File..."
4. Select the `.xpi` file

### Method 2: Development Mode
1. Open Firefox
2. Go to `about:debugging`
3. Click "This Firefox"
4. Click "Load Temporary Add-on..."
5. Select `manifest.json`

## 📁 Project Structure

```
PrayerTimesMalaysia/
├── manifest.json            # Extension configuration (MV2)
├── background.js            # Alarms, notifications, adzan control
├── adzan-player.html/.css/.js  # Adzan/doa player tab
├── styles/theme.css         # Shared look and the six themes
├── fonts/                   # Bundled Bricolage Grotesque + Schibsted Grotesk (SIL OFL)
├── icons/                   # 48px and 96px icons
├── popup/                   # Toolbar popup
├── options/                 # Settings page
├── utils/
│   ├── prayer-times.js      # Fetching, caching and scheduling (shared)
│   ├── theme.js             # Theme choice (auto by Hijri month, light/dark)
│   ├── islamic-calendar.js  # Hijri date (JAKIM, with local fallback)
│   └── prayer-reminders.js  # Quran/hadith reminders
├── store-assets/            # 1280×800 screenshots for addons.mozilla.org
└── tests/                   # Unit tests (node --test tests/*.test.js)
```

## 🎨 Themes

The popup shows a large countdown and the whole day as one line. Six themes:

- **Biasa**: light or dark
- **Ramadan**: night (khatam star band) or day (mihrab arches). During Ramadan the countdown runs to berbuka and Imsak, Imsak is added to the day, and Maghrib/Isyak are tagged berbuka/tarawih.
- **Hari Raya**: ketupat (light) or songket pucuk rebung (dark)

With the theme set to "Ikut bulan Hijrah" (the default), Ramadan and Raya switch on by themselves in Ramadan and Syawal. Light or dark follows the system unless chosen in Settings or with the popup's moon button.

## 🔐 Permissions

- **storage, alarms, notifications**: settings, scheduling and alerts
- **api.waktusolat.app, www.e-solat.gov.my**: fetching prayer times and the Hijri date
- **Access to all websites (optional)**: only requested when you turn on "mute tabs during adzan", so the extension can pause videos/music in tabs that are playing sound. Without it, those tabs are muted instead.

## 🚀 How to Use

### Initial Setup
1. **Open Settings**: Click extension icon → Settings button
2. **Select Location**: Choose your JAKIM zone from dropdown (default: TRG01)
3. **Upload Adzan**: Click "Choose File" and select your adzan audio
4. **Upload Doa** (Optional): Enable "Play Doa after Adzan" and upload doa audio
5. **Adjust Volume**: Set volume level (0-600%)
6. **Save Settings**: Click "Save Settings"

### Daily Usage
- **Check Prayer Times**: Click extension icon to view times
- **Next Prayer Badge**: Glance at toolbar icon for next prayer (SBH/ZHR/ASR/MGR/ISA)
- **Notifications**: Receive alerts 5, 4, 3, 2, 1 minutes before prayer
- **Adzan Playback**: Automatic playback at prayer time (if enabled)
- **Stop Adzan**: Click stop button in notification or player tab

## 🗺️ Supported Locations

All JAKIM zones across Malaysia:
- **Johor**: JHR01-JHR04
- **Kedah**: KDH01-KDH07
- **Kelantan**: KTN01, KTN03
- **Melaka**: MLK01
- **Negeri Sembilan**: NGS01-NGS02
- **Pahang**: PHG01-PHG06
- **Perlis**: PLS01
- **Pulau Pinang**: PNG01
- **Perak**: PRK01-PRK07
- **Sabah**: SBH01-SBH09
- **Sarawak**: SWK01-SWK09
- **Selangor**: SGR01-SGR03
- **Terengganu**: TRG01-TRG04
- **WP Kuala Lumpur**: WLP01
- **WP Labuan**: WLP02
- **WP Putrajaya**: WLP03

## ⚙️ Settings

### Location Settings
- **Zone Selection**: Dropdown with all Malaysian JAKIM zones
- **Saved Selection**: Location remembered across sessions

### Audio Settings
- **Custom Adzan**: Upload your preferred adzan audio file
- **Custom Doa**: Upload your preferred doa audio file
- **Enable Doa**: Checkbox to enable/disable doa playback
- **Volume Control**: 0-600% range with Web Audio API boost
- **Validation**: Prevents enabling features without uploaded files

### Notification Settings
- **Enable Notifications**: Toggle desktop notifications
- **Enable Athan Audio**: Toggle adzan playback
- **Mute Tabs**: Pause/mute tabs that are playing sound during adzan (asks for page access when turned on)
- **Multiple Warnings**: 5, 4, 3, 2, 1-minute advance alerts

### Developer Options
- **Test Adzan**: 10-second countdown test with your audio
- **View Changelog**: Complete version history

## 🛠️ Technical Details

### APIs Used
- **Prayer times**: `https://api.waktusolat.app/v2/solat/{zone_code}`, with JAKIM e-Solat (`www.e-solat.gov.my`) for the same zone as fallback
- **Time zone**: times are shown in Malaysia time; scheduling uses timestamps
- **Web Audio API**: Volume boosting beyond 100%

### Storage
- **Browser Local Storage**: Settings and prayer times
- **Base64 Encoding**: Audio files stored as data URLs
- **Persistent Settings**: Location and preferences saved

### Background Tasks
- **Prayer Time Updates**: Checked every 30 minutes, refetched when data is from another day, another zone or older than 6 hours (failed fetches retry after 5 minutes)
- **Prayer Checks**: Refresh frequently for accuracy
- **Warning Checks**: Every minute for advance notifications
- **Badge Updates**: Refresh frequently

## 🔧 Development

### Prerequisites
- Firefox Browser
- Text editor or IDE

### Setup
1. Clone repository
2. Make changes to files
3. Run the unit tests: `node --test tests/*.test.js` (Node 18+)
4. Load in Firefox (`about:debugging`)
5. Test functionality

### Key Files to Modify
- `background.js`: Core logic, alarms, notifications
- `options/options.js`: Settings page functionality
- `popup/popup.js`: Popup interface logic
- `adzan-player.js`: Audio playback handling

## 📝 Version

**Current Version**: 5.4

**Latest Updates**:
- New "Garis Hari" design with Ramadan and Raya themes, all in Bahasa Melayu
- Correct adzan volume (100% = normal), zone-accurate fallback, fewer permissions (see changelog.txt)
- Dynamic Hijri month greeting (Malaysia timezone)
- 150 contextual Quran and hadith reminder combinations across the five prayers
- Icon badge showing next prayer
- Custom audio file upload support
- All Malaysian locations support
- Optional doa playback
- Improved UI/UX

## 👨‍💻 Credits

Made with ❤️ by **Nazmi**

## 📄 License

MIT License - Open source and free to use
