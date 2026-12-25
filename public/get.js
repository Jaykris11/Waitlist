// The posters' QR code opens this page, so a printed poster never goes out of date.
// When the app can be installed, put its https address here: Google Play or the APK file for android, App Store or TestFlight for iphone.
const LINKS = { android: '', iphone: '' };

(function () {
  const ua = navigator.userAgent, NAMES = { android: 'Android', iphone: 'iPhone' };
  // an iPad says it is a Mac, but Macs have no touch screen
  const phone = /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : '';
  const $ = (id) => document.getElementById(id);
  const button = (href, text, look) => { const a = document.createElement('a'); a.href = href; a.textContent = text; a.className = 'btn ' + look; $('buttons').append(a); };
  const ready = (phone ? [phone] : ['android', 'iphone']).filter((p) => LINKS[p]);

  ready.forEach((p) => button(LINKS[p], 'Install on ' + NAMES[p], 'btn-white'));
  if (ready.length) {
    if (!phone) $('text').textContent = 'Open this page on your phone, or choose your phone here.';
    else if (/\.apk$/i.test(LINKS[phone])) $('text').textContent = 'Tap Install, then open the downloaded file. Android will ask you to allow it the first time.';
    return;
  }
  $('title').textContent = 'Malapit na.';
  $('text').textContent = (phone ? 'Komyut for ' + NAMES[phone] : 'Komyut') + ' isn’t ready to install yet. Join the list and we’ll email you the moment it is. Drivers get in first.';
  button('/?role=driver#waitlist', 'I’m a driver', 'btn-white');
  button('/?role=commuter#waitlist', 'I’m a commuter', 'btn-white');
})();
