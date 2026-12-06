(() => {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = '';
  // Keep the API token on the server. This client only calls our same-origin API.
  const allowedStyles = ['Cinematic', 'Photorealistic', 'Anime', '3D cartoon', 'Illustration', 'Dreamlike'];
  let busy = false;

  function overlay(message, className = '') {
    const element = document.createElement('div');
    element.className = `generation-overlay ${className}`;
    element.innerHTML = `<div class="generation-overlay-card"><span class="generation-orb">✳</span><strong>${message}</strong><span class="generation-progress"><i></i></span><small>This can take a little while.</small></div>`;
    document.body.appendChild(element);
    return element;
  }
  function errorToast(message) {
    document.querySelector('.generation-overlay')?.remove();
    const note = document.createElement('div');
    note.className = 'generation-error-toast';
    note.textContent = message;
    document.body.appendChild(note);
    window.setTimeout(() => note.remove(), 6000);
  }
  function mediaUrl(output) {
    const value = Array.isArray(output) ? output[0] : output;
    if (typeof value === 'string') return value;
    if (value && typeof value.url === 'string') return value.url;
    return '';
  }
  function showResult({ url, mode, prompt, style }) {
    const media = mode === 'video'
      ? `<video class="generated-media" src="${url}" controls autoplay loop playsinline></video>`
      : `<img class="generated-media" src="${url}" alt="${escapeHTML(prompt)}">`;
    const result = document.createElement('div');
    result.className = 'generation-result';
    result.innerHTML = `<section class="generation-result-card"><header><div><span class="eyebrow">YOUR IDEA, BROUGHT TO LIFE</span><h2>Fresh from the studio.</h2></div><button class="result-close" aria-label="Close">×</button></header><div class="result-media">${media}</div><p class="result-prompt">${escapeHTML(prompt)}</p><div class="result-actions"><a class="button button-primary result-download" href="${url}" target="_blank" rel="noopener" download>Open / download <span>↗</span></a><button class="button button-secondary result-done">Back to studio</button></div><small class="result-note">${escapeHTML(style)} · ${mode === 'video' ? 'AI video' : 'AI image'} · Save a copy before the provider’s temporary link expires.</small></section>`;
    document.body.appendChild(result);
    result.querySelector('.result-close').addEventListener('click', () => result.remove());
    result.querySelector('.result-done').addEventListener('click', () => result.remove());
    const old = JSON.parse(localStorage.getItem('dynamik-creations') || '[]');
    old.unshift({ url, mode, prompt, style, createdAt: new Date().toISOString() });
    localStorage.setItem('dynamik-creations', JSON.stringify(old.slice(0, 30)));
  }
  async function pollPrediction(id, mode, prompt, style, loader) {
    let delay = 1600;
    for (let attempt = 0; attempt < 180; attempt += 1) {
      await new Promise(resolve => window.setTimeout(resolve, delay));
      const response = await fetch(`/api/generations/${encodeURIComponent(id)}`, { credentials: 'same-origin' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not check the generation status.');
      if (data.status === 'succeeded') {
        const url = mediaUrl(data.output);
        if (!url || !/^https:\/\//i.test(url)) throw new Error('The model finished but did not return a usable media link.');
        loader.remove();
        showResult({ url, mode, prompt, style });
        return;
      }
      if (['failed', 'canceled'].includes(data.status)) throw new Error(data.error || 'The model could not finish this generation. Try another prompt.');
      delay = Math.min(Math.round(delay * 1.15), 6000);
      const label = loader.querySelector('strong');
      if (label) label.textContent = mode === 'video' ? 'Bringing your video to life…' : 'Creating your image…';
    }
    throw new Error('This generation is taking longer than expected. Please try again in a moment.');
  }
  async function handleGenerate(event) {
    const form = event.target;
    if (!form.matches('#generate-form')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (busy) return;
    const prompt = form.querySelector('#prompt')?.value.trim() || '';
    if (prompt.length < 3) { form.querySelector('#prompt')?.focus(); errorToast('Add a little more detail to your prompt first.'); return; }
    const mode = document.querySelector('[data-mode].selected')?.dataset.mode || 'image';
    const styleSelect = form.querySelector('#style-select');
    const style = allowedStyles.includes(styleSelect?.value) ? styleSelect.value : 'Cinematic';
    const aspect = form.querySelector('#aspect-select')?.value || 'Landscape';
    busy = true;
    const loader = overlay(mode === 'video' ? 'Preparing your video…' : 'Creating your image…');
    try {
      const response = await fetch('/api/generations', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode, style, aspect, duration: aspect })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Generation service is unavailable.');
      await pollPrediction(data.id, mode, prompt, style, loader);
    } catch (error) {
      loader.remove();
      errorToast(error.message || 'Something went wrong while generating your media.');
    } finally { busy = false; }
  }

  // Show a brief branded loading transition when an existing user logs in.
  document.addEventListener('submit', event => {
    if (event.target.matches('#auth-form') && event.target.dataset.mode === 'login') {
      try { sessionStorage.setItem('dynamik-login-transition', String(Date.now())); } catch {}
    }
  }, true);
  document.addEventListener('submit', handleGenerate, true);

  try {
    const started = Number(sessionStorage.getItem('dynamik-login-transition') || 0);
    sessionStorage.removeItem('dynamik-login-transition');
    if (started && Date.now() - started < 10000) {
      const loader = overlay('Welcome back. Opening your studio…', 'login-transition');
      window.setTimeout(() => loader.remove(), 850);
    }
  } catch {}
})();
