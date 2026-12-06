(() => {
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
    const safeUrl = escapeHTML(url);
    const media = mode === 'video'
      ? `<video class="generated-media" src="${safeUrl}" controls autoplay loop playsinline></video>`
      : `<img class="generated-media" src="${safeUrl}" alt="${escapeHTML(prompt)}">`;
    const editButton = mode === 'image' ? '<button class="button button-secondary result-edit">Edit / add more</button>' : '';
    const result = document.createElement('div');
    result.className = 'generation-result';
    result.innerHTML = `<section class="generation-result-card"><header><div><span class="eyebrow">YOUR IDEA, BROUGHT TO LIFE</span><h2>Fresh from the studio.</h2></div><button class="result-close" aria-label="Close">×</button></header><div class="result-media">${media}</div><p class="result-prompt">${escapeHTML(prompt)}</p><div class="result-actions"><a class="button button-primary result-download" href="${safeUrl}" target="_blank" rel="noopener" download>Open / download <span>↗</span></a>${editButton}<button class="button button-secondary result-done">Back to studio</button></div><small class="result-note">${escapeHTML(style)} · ${mode === 'video' ? 'AI video' : 'AI image'} · Save a copy before the temporary result expires.</small><div class="result-edit-panel" hidden><label for="result-edit-prompt">What would you like to change or add?</label><textarea id="result-edit-prompt" maxlength="600" placeholder="Add a moonlit sky, change the colors to teal, or add flowers in the foreground…"></textarea><div class="result-edit-actions"><button class="button button-primary result-edit-submit">Apply edit</button><button class="button button-secondary result-edit-cancel">Cancel</button></div></div></section>`;
    document.body.appendChild(result);
    result.querySelector('.result-close').addEventListener('click', () => result.remove());
    result.querySelector('.result-done').addEventListener('click', () => result.remove());
    result.querySelector('.result-edit')?.addEventListener('click', () => {
      const panel = result.querySelector('.result-edit-panel');
      panel.hidden = !panel.hidden;
      if (!panel.hidden) result.querySelector('#result-edit-prompt').focus();
    });
    result.querySelector('.result-edit-cancel')?.addEventListener('click', () => { result.querySelector('.result-edit-panel').hidden = true; });
    result.querySelector('.result-edit-submit')?.addEventListener('click', () => editResult({ result, url, mode, prompt, style }));
    const old = JSON.parse(localStorage.getItem('dynamik-creations') || '[]');
    old.unshift({ url, mode, prompt, style, createdAt: new Date().toISOString() });
    localStorage.setItem('dynamik-creations', JSON.stringify(old.slice(0, 30)));
  }
  async function editResult(context) {
    if (busy) return;
    const { result, url, mode, style } = context;
    const editPrompt = result.querySelector('#result-edit-prompt').value.trim();
    const match = url.match(/^\/api\/generated\/([a-f0-9-]{36})$/i);
    if (!match) { errorToast('This image is no longer available to edit. Generate it again first.'); return; }
    if (editPrompt.length < 3) { result.querySelector('#result-edit-prompt').focus(); errorToast('Describe what you want to change or add.'); return; }
    busy = true;
    const loader = overlay('Updating your image…');
    try {
      const response = await fetch(`/api/generations/${encodeURIComponent(match[1])}/edit`, {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: editPrompt })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not edit the image.');
      const updatedUrl = mediaUrl(data.output);
      if (!updatedUrl.startsWith('/api/generated/')) throw new Error('The edited image did not return a usable link.');
      const image = result.querySelector('.generated-media');
      image.src = updatedUrl;
      image.alt = editPrompt;
      result.querySelector('.result-prompt').textContent = editPrompt;
      result.querySelector('.result-edit-panel').hidden = true;
      context.url = updatedUrl;
      context.prompt = editPrompt;
      const creations = JSON.parse(localStorage.getItem('dynamik-creations') || '[]');
      const saved = creations.find(item => item.url === url);
      if (saved) { saved.url = updatedUrl; saved.prompt = editPrompt; saved.style = style; localStorage.setItem('dynamik-creations', JSON.stringify(creations)); }
      loader.remove();
    } catch (error) {
      loader.remove();
      errorToast(error.message || 'Something went wrong while editing this image.');
    } finally { busy = false; }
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
        const safeMediaUrl = /^https:\/\//i.test(url) || (url.startsWith('/') && !url.startsWith('//'));
        if (!url || !safeMediaUrl) throw new Error('The model finished but did not return a usable media link.');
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
    busy = true;
    const loader = overlay(mode === 'video' ? 'Preparing your video…' : 'Creating your image…');
    try {
      const response = await fetch('/api/generations', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode, style })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Generation service is unavailable.');
      await pollPrediction(data.id, mode, prompt, style, loader);
    } catch (error) {
      loader.remove();
      errorToast(error.message || 'Something went wrong while generating your media.');
    } finally { busy = false; }
  }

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
