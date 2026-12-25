(function () {
  const form = document.getElementById('waitlistForm');
  const submitBtn = document.getElementById('submitBtn');
  const feedback = document.getElementById('formFeedback');
  const areaLabel = document.getElementById('areaLabel');
  const areaInput = document.getElementById('areaOrRoute');
  const roleInputs = document.querySelectorAll('input[name="role"]');

  function updateContextualField(role) {
    const driver = role === 'driver';
    areaLabel.textContent = driver ? 'Your vehicle and route (optional)' : 'Where you usually ride (optional)';
    areaInput.placeholder = driver ? 'Jeepney, SM City Lipa – Robinsons Lipa' : 'Sabang to SM City Lipa';
  }

  function pickRole(role) {
    const input = document.querySelector(`input[name="role"][value="${role}"]`);
    if (!input) return;
    input.checked = true;
    updateContextualField(role);
  }

  // posters can link straight to a role: /?role=driver#waitlist
  const wanted = new URLSearchParams(window.location.search).get('role');
  if (wanted === 'driver' || wanted === 'commuter') pickRole(wanted);
  document.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', () => pickRole(a.dataset.pick)));

  document.getElementById('boards').addEventListener('click', (e) => {
    const board = e.target.closest('.board');
    if (!board) return;
    areaInput.value = board.textContent;
    document.getElementById('waitlist').scrollIntoView();
    document.getElementById('fullName').focus({ preventScroll: true });
  });

  roleInputs.forEach((input) => {
    input.addEventListener('change', (e) => updateContextualField(e.target.value));
  });

  function showFeedback(message, isError) {
    feedback.textContent = message;
    feedback.className = 'form-feedback ' + (isError ? 'is-error' : 'is-success');
    feedback.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.hidden = true;

    const fullName = document.getElementById('fullName').value.trim();
    const email = document.getElementById('email').value.trim();
    const role = document.querySelector('input[name="role"]:checked')?.value || '';
    const areaOrRoute = areaInput.value.trim();

    if (fullName.length < 2) {
      showFeedback('Please enter your full name.', true);
      document.getElementById('fullName').focus();
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFeedback('Please enter a valid email address.', true);
      document.getElementById('email').focus();
      return;
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Saving your spot…';

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, role, areaOrRoute }),
      });
      const data = await res.json();

      if (!res.ok) {
        showFeedback(data.error || 'Could not submit right now. Please try again.', true);
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      } else {
        const status = data.alreadyJoined ? 'existing' : 'joined';
        window.location.href =
          '/waitlisted?role=' + encodeURIComponent(role) + '&status=' + encodeURIComponent(status);
      }
    } catch {
      showFeedback('Network error. Please check your connection and try again.', true);
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
})();
