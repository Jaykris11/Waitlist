// The posters' QR code opens this page, so a printed poster never goes out of date.
// Today both phones install the web version (/app). When there is a store version, put its https address here and the button goes there instead.
const LINKS = { android: '', iphone: '' };

(function () {
  const ua = navigator.userAgent;
  // an iPad says it is a Mac, but Macs have no touch screen
  const phone = /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : '';
  const $ = (id) => document.getElementById(id);
  const button = (text, look, go) => { const b = document.createElement(typeof go === 'string' ? 'a' : 'button'); if (typeof go === 'string') b.href = go; else b.onclick = go; b.textContent = text; b.className = 'btn ' + look; $('buttons').append(b); return b; };
  const steps = (list) => { $('steps').innerHTML = list.map((s) => `<li>${s}</li>`).join(''); $('steps').hidden = false; };
  const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.500 12 2.800l4 3.700M8 10H6v11h12V10h-2"/></svg>';

  if (LINKS[phone]) return void button('Install Komyut', 'btn-white', LINKS[phone]);
  if (!phone) {
    $('text').textContent = 'Open komyutlipa.vercel.app/get on your phone to install it, or try it here first.';
    return void button('Try it here', 'btn-white', '/app');
  }
  // the browsers inside Messenger, Facebook, Instagram and TikTok cannot install anything
  if (/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview/i.test(ua)) {
    $('text').textContent = `This browser can’t install apps. Copy the link and open it in ${phone === 'iphone' ? 'Safari' : 'Chrome'}.`;
    const copy = button('Copy the link', 'btn-white', async () => { try { await navigator.clipboard.writeText(location.origin + '/get'); copy.textContent = 'Copied'; } catch { copy.textContent = 'komyutlipa.vercel.app/get'; } });
    return;
  }
  if (phone === 'iphone') {
    $('text').textContent = 'Put it on your iPhone in three taps:';
    steps([`Tap Share ${SHARE} in Safari. If you don’t see it, tap ••• first.`, 'Scroll down and tap Add to Home Screen.', 'Tap Add. Komyut is now with your other apps.']);
    return void button('Try it first', 'btn-white', '/app');
  }
  $('text').textContent = 'Tap Install and Komyut goes on your phone.';
  const manual = () => { $('text').textContent = 'Put it on your phone in three taps:'; steps(['Tap ⋮ at the top of Chrome.', 'Tap Add to Home screen.', 'Tap Install.']); };
  let ask = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { $('title').textContent = 'Installed.'; $('text').textContent = 'Komyut is with your other apps now.'; $('steps').hidden = true; });
  button('Install', 'btn-white', () => { if (ask) { ask.prompt(); ask = null; } else manual(); });
  button('Try it first', 'btn-line', '/app');
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/app' }).catch(() => {});
