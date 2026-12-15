const button = document.getElementById('copy-narrow-space');
const status = document.getElementById('copy-status');
const field = document.getElementById('copy-space');

if (button && status && field) {
  let pending = false;
  button.addEventListener('click', async () => {
    if (pending) return;
    pending = true;
    button.setAttribute('aria-disabled', 'true');
    status.textContent = 'Copying…';
    const warning = setTimeout(() => {
      status.textContent = 'Still waiting for your browser. Copying has not been confirmed.';
    }, 10000);
    try {
      if (typeof navigator.clipboard?.writeText !== 'function') {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText('\u202F');
      status.textContent = 'Copied one narrow no-break space (U+202F). You can paste it now.';
    } catch {
      status.textContent = 'Could not copy automatically. Select the character in the field and use your device’s Copy command.';
      field.focus();
      field.select();
    } finally {
      clearTimeout(warning);
      pending = false;
      button.removeAttribute('aria-disabled');
    }
  });
  button.hidden = false;
}
