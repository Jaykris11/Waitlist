(function () {
  const form = document.getElementById('waitlistForm');
  const submitBtn = document.getElementById('submitBtn');
  const feedback = document.getElementById('formFeedback');
  const loadingSkeleton = document.getElementById('loadingSkeleton');
  const areaLabel = document.getElementById('areaLabel');
  const areaInput = document.getElementById('areaOrRoute');
  const roleInputs = document.querySelectorAll('input[name="role"]');

  function updateContextualField(role) {
    if (role === 'driver') {
      areaLabel.textContent = 'Vehicle & Route / TODA (Optional)';
      areaInput.placeholder = 'e.g. Jeepney – SM Lipa to Public Market';
    } else {
      areaLabel.textContent = 'Barangay / Area in Lipa (Optional)';
      areaInput.placeholder = 'e.g. Poblacion, Marawoy, Sabang, SM Lipa';
    }
  }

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
    loadingSkeleton.hidden = true;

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
    submitBtn.textContent = 'Saving your spot...';

    // Show skeleton frames ONLY when the network is slow (>250ms)
    const slowTimer = setTimeout(() => {
      loadingSkeleton.hidden = false;
    }, 250);

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, role, areaOrRoute }),
      });
      const data = await res.json();
      clearTimeout(slowTimer);
      loadingSkeleton.hidden = true;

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
      clearTimeout(slowTimer);
      loadingSkeleton.hidden = true;
      showFeedback('Network error. Please check your connection and try again.', true);
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
})();
