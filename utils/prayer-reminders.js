(function(global) {
  'use strict';

  const COMMON = [
    { id: 'appointed-times', text: 'Jaga solat {prayer} pada waktunya; solat ialah kewajipan yang ditetapkan waktunya bagi orang beriman.', source: 'Al-Quran, Surah an-Nisa’ 4:103', url: 'https://quran.com/4/103' },
    { id: 'remember-allah', text: 'Dirikan solat {prayer} untuk mengingati Allah. Berhenti seketika daripada kesibukan dan hadirkan hati.', source: 'Al-Quran, Surah Taha 20:14', url: 'https://quran.com/20/14' },
    { id: 'seek-help', text: 'Jadikan solat {prayer} tempat memohon pertolongan dengan sabar dan solat.', source: 'Al-Quran, Surah al-Baqarah 2:45', url: 'https://quran.com/2/45' },
    { id: 'humble-prayer', text: 'Menuju solat {prayer} dengan khusyuk; kejayaan orang beriman dikaitkan dengan kekhusyukan dalam solat.', source: 'Al-Quran, Surah al-Mu’minun 23:1–2', url: 'https://quran.com/23/1-2' },
    { id: 'prayer-guards-character', text: 'Biarkan solat {prayer} membentuk akhlak, kerana solat yang ditegakkan mencegah perbuatan keji dan mungkar.', source: 'Al-Quran, Surah al-‘Ankabut 29:45', url: 'https://quran.com/29/45' },
    { id: 'guard-all-prayers', text: 'Peliharalah solat {prayer} bersama semua solat yang lain, dan berdirilah di hadapan Allah dengan penuh taat.', source: 'Al-Quran, Surah al-Baqarah 2:238', url: 'https://quran.com/2/238' },
    { id: 'constant-prayer', text: 'Kekalkan hubungan dengan Allah melalui solat {prayer}; orang yang tetap mengerjakan solat dipuji dalam al-Quran.', source: 'Al-Quran, Surah al-Ma‘arij 70:22–23', url: 'https://quran.com/70/22-23' },
    { id: 'careful-prayer', text: 'Pelihara solat {prayer} dengan tertib dan perhatian, sebagaimana sifat orang yang dimuliakan di dalam syurga.', source: 'Al-Quran, Surah al-Ma‘arij 70:34–35', url: 'https://quran.com/70/34-35' },
    { id: 'not-heedless', text: 'Jangan biarkan solat {prayer} menjadi rutin yang lalai; al-Quran memberi amaran kepada orang yang cuai terhadap solatnya.', source: 'Al-Quran, Surah al-Ma‘un 107:4–5', url: 'https://quran.com/107/4-5' },
    { id: 'answer-for-prayer', text: 'Apabila ditanya sebab mereka berada dalam azab, jawapan pertama yang disebut ialah tidak termasuk orang yang bersolat.', source: 'Al-Quran, Surah al-Muddaththir 74:42–43', url: 'https://quran.com/74/42-43' },
    { id: 'good-deeds-erase', text: 'Dirikan solat {prayer}; sesungguhnya kebaikan menghapuskan keburukan. Jadikan solat titik mula untuk memperbaiki diri.', source: 'Al-Quran, Surah Hud 11:114', url: 'https://quran.com/11/114' },
    { id: 'luqman-prayer', text: 'Nasihat Luqman kepada anaknya bermula dengan mendirikan solat, menyeru kebaikan, mencegah kemungkaran dan bersabar.', source: 'Al-Quran, Surah Luqman 31:17', url: 'https://quran.com/31/17' },
    { id: 'dua-family-prayer', text: 'Doakan agar diri dan keluarga menjadi orang yang tetap mendirikan solat, sebagaimana doa Nabi Ibrahim عليه السلام.', source: 'Al-Quran, Surah Ibrahim 14:40', url: 'https://quran.com/14/40' },
    { id: 'warning-neglect', text: 'Al-Quran mengingatkan tentang generasi yang mensia-siakan solat dan mengikuti hawa nafsu. Pelihara solat {prayer}.', source: 'Al-Quran, Surah Maryam 19:59', url: 'https://quran.com/19/59' },
    { id: 'worship-protection', text: 'Dirikan solat {prayer} dan bertakwa kepada Allah; kepada-Nya seluruh manusia akan dihimpunkan.', source: 'Al-Quran, Surah al-An‘am 6:72', url: 'https://quran.com/6/72' },
    { id: 'five-prayers-river', text: 'Lima solat sehari diumpamakan seperti mandi lima kali di sungai yang membersihkan kekotoran; Allah menghapuskan kesalahan dengannya.', source: 'Riwayat al-Bukhari, no. 528', url: 'https://sunnah.com/bukhari:528' },
    { id: 'prayer-is-light', text: 'Nabi ﷺ menyifatkan solat sebagai cahaya. Bawalah cahaya itu daripada solat {prayer} ke dalam baki harimu.', source: 'Riwayat Muslim, no. 223', url: 'https://sunnah.com/muslim:223' },
    { id: 'closest-in-sujud', text: 'Seorang hamba paling dekat dengan Tuhannya ketika sujud; perbanyakkan doa dalam sujud solat {prayer}.', source: 'Riwayat Muslim, no. 482', url: 'https://sunnah.com/muslim:482' },
    { id: 'congregation-degrees', text: 'Solat berjemaah mempunyai kelebihan dua puluh tujuh darjat berbanding solat bersendirian.', source: 'Riwayat al-Bukhari, no. 645', url: 'https://sunnah.com/bukhari:645' },
    { id: 'steps-to-mosque', text: 'Setiap langkah menuju masjid untuk solat fardu menghapus satu kesalahan dan mengangkat satu darjat.', source: 'Riwayat Muslim, no. 666', url: 'https://sunnah.com/muslim:666' }
  ];

  const SPECIFIC = {
    Subuh: [
      { id: 'dawn-witnessed', text: 'Bacaan pada waktu Subuh disaksikan. Mulakan hari dengan al-Quran dan solat yang hadir hati.', source: 'Al-Quran, Surah al-Isra’ 17:78', url: 'https://quran.com/17/78' },
      { id: 'angels-subuh', text: 'Malaikat malam dan siang berhimpun ketika Subuh; berusahalah agar mereka mendapati kita sedang bersolat.', source: 'Riwayat al-Bukhari, no. 555', url: 'https://sunnah.com/bukhari:555' },
      { id: 'before-sunrise', text: 'Nabi ﷺ menyampaikan kelebihan besar bagi orang yang menjaga solat sebelum matahari terbit.', source: 'Riwayat Muslim, no. 634a', url: 'https://sunnah.com/muslim:634a' },
      { id: 'two-cool-prayers-subuh', text: 'Subuh ialah salah satu daripada dua solat pada waktu dingin yang dijanjikan sebagai sebab memasuki syurga.', source: 'Riwayat Muslim, no. 635a', url: 'https://sunnah.com/muslim:635a' },
      { id: 'night-reward-subuh', text: 'Subuh dan Isyak berjemaah membawa ganjaran seumpama menghidupkan malam dengan ibadah.', source: 'Riwayat at-Tirmizi, no. 221 (sahih)', url: 'https://sunnah.com/tirmidhi:221' },
      { id: 'fajr-named-quran', text: 'Al-Quran sendiri menyebut “solat Subuh” sebagai sempadan waktu privasi sebelum fajar.', source: 'Al-Quran, Surah an-Nur 24:58', url: 'https://quran.com/24/58' },
      { id: 'fajr-sunnah-world', text: 'Dua rakaat sunat sebelum Subuh lebih baik daripada dunia dan segala isinya.', source: 'Riwayat at-Tirmizi, no. 416 (sahih)', url: 'https://sunnah.com/tirmidhi:416' },
      { id: 'fajr-heavy-reward', text: 'Subuh dan Isyak paling berat bagi orang munafik; jika manusia mengetahui ganjarannya, mereka tetap akan hadir walau merangkak.', source: 'Riwayat al-Bukhari, no. 657', url: 'https://sunnah.com/bukhari:657' },
      { id: 'catch-fajr-rakah', text: 'Sesiapa yang sempat satu rakaat Subuh sebelum matahari terbit dikira telah mendapat solat Subuh.', source: 'Riwayat Muslim, no. 608a', url: 'https://sunnah.com/muslim:608a' },
      { id: 'fajr-sunnah-recitation', text: 'Dalam dua rakaat sunat Subuh, Nabi ﷺ membaca Surah al-Kafirun dan Surah al-Ikhlas.', source: 'Riwayat Muslim, no. 726', url: 'https://sunnah.com/muslim:726' }
    ],
    Zohor: [
      { id: 'sun-decline', text: 'Masuknya Zohor pada gelincir matahari mengingatkan bahawa perjalanan hari juga mempunyai waktu untuk kembali kepada Allah.', source: 'Al-Quran, Surah al-Isra’ 17:78', url: 'https://quran.com/17/78' },
      { id: 'noon-praise', text: 'Allah menyebut pujian bagi-Nya pada waktu petang dan ketika tengah hari; sambut Zohor dengan tasbih dan syukur.', source: 'Al-Quran, Surah ar-Rum 30:18', url: 'https://quran.com/30/18' },
      { id: 'zohor-window', text: 'Waktu Zohor berterusan sehingga masuk Asar. Tunaikan lebih awal agar urusan dunia tidak melalaikan.', source: 'Riwayat Muslim, no. 612a', url: 'https://sunnah.com/muslim:612a' },
      { id: 'zohor-rawatib', text: 'Menjaga empat rakaat sebelum dan empat selepas Zohor mempunyai kelebihan perlindungan daripada api neraka.', source: 'Riwayat at-Tirmizi, no. 428 (sahih)', url: 'https://sunnah.com/tirmidhi:428' },
      { id: 'zohor-heat', text: 'Ketika panas sangat terik, Nabi ﷺ mengajar supaya Zohor dilewatkan sedikit hingga cuaca lebih reda.', source: 'Riwayat al-Bukhari, no. 533', url: 'https://sunnah.com/bukhari:533' },
      { id: 'zohor-at-midday', text: 'Antara kebiasaan Nabi ﷺ ialah menunaikan Zohor ketika tengah hari, dengan kelonggaran ketika panas yang sangat terik.', source: 'Riwayat al-Bukhari, no. 560', url: 'https://sunnah.com/bukhari:560' },
      { id: 'zohor-two-before-after', text: 'Ibn Umar mengingati Nabi ﷺ menjaga dua rakaat sebelum Zohor dan dua rakaat selepasnya.', source: 'Riwayat al-Bukhari, no. 1180', url: 'https://sunnah.com/bukhari:1180' },
      { id: 'rawatib-house-paradise', text: 'Dua belas rakaat sunat rawatib sehari semalam menjadi sebab dibina sebuah rumah di syurga; rawatib Zohor termasuk di dalam amalan ini.', source: 'Riwayat Muslim, no. 728a', url: 'https://sunnah.com/muslim:728a' },
      { id: 'zohor-cooling-detail', text: 'Dalam cuaca yang terlalu panas bagi orang menuju jemaah, syariat memberi ruang menunggu sehingga panas sedikit reda.', source: 'Riwayat Muslim, no. 616', url: 'https://sunnah.com/muslim:616' },
      { id: 'jibril-zohor-time', text: 'Jibril menunjukkan waktu Zohor bermula sebaik matahari tergelincir; setiap waktu solat mempunyai sempadan yang perlu dijaga.', source: 'Riwayat at-Tirmizi, no. 149', url: 'https://sunnah.com/tirmidhi:149' }
    ],
    Asar: [
      { id: 'middle-prayer', text: 'Peliharalah semua solat, khususnya solat pertengahan yang diterangkan dalam hadis sebagai solat Asar.', source: 'Al-Quran, Surah al-Baqarah 2:238; Riwayat al-Bukhari, no. 2931', url: 'https://quran.com/2/238' },
      { id: 'loss-asar', text: 'Amaran tentang terlepas Asar sangat berat—seumpama kehilangan keluarga dan harta. Jangan biarkan kesibukan menangguhkannya.', source: 'Riwayat al-Bukhari, no. 552', url: 'https://sunnah.com/bukhari:552' },
      { id: 'abandon-asar', text: 'Nabi ﷺ memberi amaran keras terhadap meninggalkan solat Asar dengan sengaja.', source: 'Riwayat al-Bukhari, no. 553', url: 'https://sunnah.com/bukhari:553' },
      { id: 'angels-asar', text: 'Malaikat malam dan siang berhimpun ketika Asar; semoga mereka meninggalkan kita dalam keadaan bersolat.', source: 'Riwayat al-Bukhari, no. 555', url: 'https://sunnah.com/bukhari:555' },
      { id: 'two-cool-prayers-asar', text: 'Asar ialah salah satu daripada dua solat pada waktu dingin yang dijanjikan sebagai sebab memasuki syurga.', source: 'Riwayat Muslim, no. 635a', url: 'https://sunnah.com/muslim:635a' },
      { id: 'before-sunset-praise', text: 'Bertasbihlah memuji Tuhan sebelum matahari terbenam; biarkan Asar menjadi tanda ingatan sebelum hari berakhir.', source: 'Al-Quran, Surah Qaf 50:39', url: 'https://quran.com/50/39' },
      { id: 'guard-fajr-asar', text: 'Nabi ﷺ menekankan agar tidak dikalahkan oleh tidur atau urusan sehingga terlepas solat sebelum terbit dan sebelum terbenam matahari.', source: 'Riwayat al-Bukhari, no. 554', url: 'https://sunnah.com/bukhari:554' },
      { id: 'catch-asar-rakah', text: 'Sesiapa yang sempat satu rakaat Asar sebelum matahari terbenam dikira telah mendapat solat Asar.', source: 'Riwayat Muslim, no. 608a', url: 'https://sunnah.com/muslim:608a' },
      { id: 'asar-before-sunset-fire', text: 'Nabi ﷺ menyampaikan kelebihan besar bagi orang yang menjaga solat sebelum matahari terbit dan sebelum terbenam.', source: 'Riwayat Muslim, no. 634a', url: 'https://sunnah.com/muslim:634a' },
      { id: 'jibril-asar-time', text: 'Jibril mengajar sempadan waktu Asar; tunaikannya ketika waktu masih lapang dan jangan menunggu matahari hampir terbenam.', source: 'Riwayat at-Tirmizi, no. 149', url: 'https://sunnah.com/tirmidhi:149' }
    ],
    Maghrib: [
      { id: 'two-ends-day', text: 'Dirikan solat pada dua penghujung siang dan pada bahagian awal malam; Maghrib menandai peralihan yang penuh ingatan.', source: 'Al-Quran, Surah Hud 11:114', url: 'https://quran.com/11/114' },
      { id: 'evening-glorify', text: 'Bertasbihlah kepada Allah ketika memasuki petang. Jadikan Maghrib pembuka malam dengan syukur.', source: 'Al-Quran, Surah ar-Rum 30:17', url: 'https://quran.com/30/17' },
      { id: 'maghrib-window', text: 'Waktu Maghrib berterusan hingga hilangnya cahaya merah senja. Tunaikannya tanpa berlengah.', source: 'Riwayat Muslim, no. 612a', url: 'https://sunnah.com/muslim:612a' },
      { id: 'do-not-delay-stars', text: 'Umat berada dalam kebaikan selagi Maghrib tidak dilambatkan hingga bintang kelihatan banyak.', source: 'Riwayat Abu Dawud, no. 418 (hasan sahih)', url: 'https://sunnah.com/abudawud:418' },
      { id: 'maghrib-rawatib', text: 'Nabi ﷺ menjaga dua rakaat selepas Maghrib di rumah. Lengkapkan fardu dengan rawatib jika mampu.', source: 'Riwayat al-Bukhari, no. 1180', url: 'https://sunnah.com/bukhari:1180' },
      { id: 'maghrib-early-light', text: 'Para sahabat selesai Maghrib bersama Nabi ﷺ ketika cahaya masih cukup untuk melihat tempat jatuhnya anak panah.', source: 'Riwayat al-Bukhari, no. 559', url: 'https://sunnah.com/bukhari:559' },
      { id: 'maghrib-after-sunset', text: 'Nabi ﷺ menunaikan Maghrib sebaik matahari terbenam. Sambut masuk waktunya tanpa lengah.', source: 'Riwayat al-Bukhari, no. 560', url: 'https://sunnah.com/bukhari:560' },
      { id: 'before-maghrib-voluntary', text: 'Nabi ﷺ menggalakkan dua rakaat sunat sebelum fardu Maghrib bagi sesiapa yang mahu, tanpa menjadikannya kewajipan.', source: 'Riwayat al-Bukhari, no. 1183', url: 'https://sunnah.com/bukhari:1183' },
      { id: 'jibril-maghrib-time', text: 'Dalam pengajaran Jibril tentang waktu solat, Maghrib ditunaikan apabila matahari terbenam dan orang berpuasa berbuka.', source: 'Riwayat at-Tirmizi, no. 149', url: 'https://sunnah.com/tirmidhi:149' },
      { id: 'evening-remembrance', text: 'Ingatlah Tuhan dengan rendah hati pada waktu petang; Maghrib ialah peluang menyatukan solat, zikir dan syukur.', source: 'Al-Quran, Surah al-A‘raf 7:205', url: 'https://quran.com/7/205' }
    ],
    Isyak: [
      { id: 'night-darkness', text: 'Solat diperintahkan hingga gelap malam. Tutup kesibukan hari dengan Isyak yang tenang.', source: 'Al-Quran, Surah al-Isra’ 17:78', url: 'https://quran.com/17/78' },
      { id: 'after-isha-privacy', text: 'Al-Quran menyebut waktu selepas Isyak sebagai salah satu waktu privasi; ia menandai bermulanya rehat malam.', source: 'Al-Quran, Surah an-Nur 24:58', url: 'https://quran.com/24/58' },
      { id: 'isha-window', text: 'Nabi ﷺ menerangkan waktu Isyak hingga pertengahan malam. Jangan menangguhkannya tanpa sebab.', source: 'Riwayat Muslim, no. 612a', url: 'https://sunnah.com/muslim:612a' },
      { id: 'half-night-reward', text: 'Isyak berjemaah diberi ganjaran seumpama beribadah separuh malam.', source: 'Riwayat at-Tirmizi, no. 221 (sahih)', url: 'https://sunnah.com/tirmidhi:221' },
      { id: 'heavy-but-rewarding', text: 'Isyak dan Subuh terasa paling berat bagi orang munafik; mengetahui ganjarannya mendorong seseorang hadir walau dengan susah.', source: 'Riwayat al-Bukhari, no. 657', url: 'https://sunnah.com/bukhari:657' },
      { id: 'avoid-sleep-before-isha', text: 'Nabi ﷺ tidak menyukai tidur sebelum Isyak dan perbualan yang tidak perlu selepasnya, agar solat dan rehat malam terpelihara.', source: 'Riwayat al-Bukhari, no. 568', url: 'https://sunnah.com/bukhari:568' },
      { id: 'waiting-is-prayer', text: 'Orang yang menunggu Isyak dikira berada dalam solat sepanjang penantiannya.', source: 'Riwayat al-Bukhari, no. 572', url: 'https://sunnah.com/bukhari:572' },
      { id: 'isha-rawatib', text: 'Nabi ﷺ menjaga dua rakaat sunat selepas Isyak di rumah.', source: 'Riwayat al-Bukhari, no. 1180', url: 'https://sunnah.com/bukhari:1180' },
      { id: 'isha-congregation-half-night', text: 'Sesiapa menunaikan Isyak berjemaah mendapat ganjaran seolah-olah beribadah hingga separuh malam.', source: 'Riwayat Muslim, no. 656a', url: 'https://sunnah.com/muslim:656a' },
      { id: 'jibril-isha-time', text: 'Jibril menunjukkan bahawa Isyak bermula apabila cahaya senja hilang; satu pertiga malam juga termasuk dalam waktu pilihannya.', source: 'Riwayat at-Tirmizi, no. 149', url: 'https://sunnah.com/tirmidhi:149' }
    ]
  };

  const ALIASES = {
    fajr: 'Subuh', subuh: 'Subuh', dhuhr: 'Zohor', zuhr: 'Zohor', zohor: 'Zohor',
    asr: 'Asar', asar: 'Asar', maghrib: 'Maghrib', isha: 'Isyak', isyak: 'Isyak'
  };

  function normalizePrayerName(name) {
    return ALIASES[String(name || '').trim().toLowerCase()] || 'Solat';
  }

  function getForPrayer(name) {
    const prayer = normalizePrayerName(name);
    const common = COMMON.map((item) => ({
      ...item,
      id: `${prayer.toLowerCase()}-${item.id}`,
      text: item.text.replaceAll('{prayer}', prayer)
    }));
    return [...(SPECIFIC[prayer] || []), ...common];
  }

  function pick(name, excludedId) {
    const reminders = getForPrayer(name);
    const candidates = reminders.filter((item) => item.id !== excludedId);
    return candidates[Math.floor(Math.random() * candidates.length)] || reminders[0];
  }

  global.PrayerReminders = { normalizePrayerName, getForPrayer, pick };
})(typeof globalThis !== 'undefined' ? globalThis : window);
