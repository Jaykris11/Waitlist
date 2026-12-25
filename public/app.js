(function () {
  const $ = (id) => document.getElementById(id);
  const form = $('waitlistForm'), submitBtn = $('submitBtn'), feedback = $('formFeedback'), route = $('route');
  const boards = [...$('boards').children], lines = document.querySelectorAll('[data-line]');

  // the six routes are written once, in the page
  boards.forEach((b, i) => {
    route.insertBefore(new Option(b.textContent, b.textContent), route.lastElementChild);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('mouseenter', () => light(i));
    b.addEventListener('mouseleave', showRoute);
    b.addEventListener('click', () => { route.value = route.value === b.textContent ? '' : b.textContent; showRoute(); });
  });
  function light(i) {
    document.querySelector('.map').classList.toggle('picked', i >= 0);
    lines.forEach((l) => l.classList.toggle('on', Number(l.dataset.line) === i));
  }
  function showRoute() {
    boards.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === route.value)));
    light(boards.findIndex((b) => b.textContent === route.value));
    $('otherField').hidden = route.value !== 'other';
  }
  route.addEventListener('change', showRoute);

  const role = () => form.elements.role.value;
  function showRole() {
    $('vehicleSet').hidden = role() !== 'driver';
    $('routeLabel').textContent = role() === 'driver' ? 'My route' : 'The route I ride most';
  }
  function pickRole(r) { form.elements.role.value = r; showRole(); }
  form.elements.role.forEach((r) => r.addEventListener('change', showRole));
  document.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', () => pickRole(a.dataset.pick)));
  // posters can link straight to a role: /?role=driver#waitlist
  const wanted = new URLSearchParams(location.search).get('role');
  if (wanted === 'driver' || wanted === 'commuter') pickRole(wanted); else showRole();
  showRoute();

  const demo = $('demo'), demoBtn = $('demoBtn');
  const label = () => { demoBtn.textContent = demo.paused ? 'Play' : 'Pause'; };
  demo.addEventListener('play', label);
  demo.addEventListener('pause', label);
  demoBtn.addEventListener('click', () => (demo.paused ? demo.play() : demo.pause()));
  label();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) demo.play().catch(() => {});

  function fail(message, field) {
    feedback.textContent = message;
    feedback.hidden = false;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.hidden = true;
    const name = $('fullName'), email = $('email');
    [name, email].forEach((f) => f.removeAttribute('aria-invalid'));
    if (name.value.trim().length < 2) return fail('Please enter your full name.', name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return fail('Please enter a valid email, like juan@example.com.', email);

    const road = route.value === 'other' ? $('otherRoute').value.trim() : route.value;
    const areaOrRoute = [role() === 'driver' ? form.elements.vehicle.value : '', road].filter(Boolean).join(', ');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving your spot…';
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: name.value.trim(), email: email.value.trim(), role: role(), areaOrRoute }),
      });
      const data = await res.json();
      if (res.ok) {
        location.href = '/waitlisted?role=' + role() + '&status=' + (data.alreadyJoined ? 'existing' : 'joined');
        return;
      }
      fail(data.error || 'We couldn’t save your spot. Please try again.');
    } catch {
      fail('We couldn’t reach the server. Check your connection and try again.');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Join the waitlist';
  });
})();
