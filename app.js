const app = document.querySelector('#app');
const USERS_KEY = 'dynamik-users';
const SESSION_KEY = 'dynamik-session';
const imageSamples = [
  { url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1000&q=85', title: 'The quiet hour', kind: 'Cinematic · 16:9' },
  { url: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=85', title: 'A sky full of wonder', kind: 'Dreamscape · 1:1' },
  { url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1000&q=85', title: 'Somewhere in the cosmos', kind: 'Sci-fi · 4:5' },
  { url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85', title: 'Into the wild', kind: 'Editorial · 16:9' }
];
let state = { user: null, page: 'home', mode: 'image', style: 'Cinematic', aspect: 'Landscape', prompt: '', notice: '' };

function getUsers() { try { return JSON.parse(localStorage.getItem(USERS_KEY) || '{}'); } catch { return {}; } }
function saveSession(user) { localStorage.setItem(SESSION_KEY, JSON.stringify(user)); state.user = user; }
function escapeHTML(value = '') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function initials(name = 'D') { return name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase(); }
function toast(message) { state.notice = message; render(); setTimeout(() => { state.notice = ''; const n = document.querySelector('.toast'); if (n) n.remove(); }, 2800); }

function renderAuth(mode = 'signup') {
  const signup = mode === 'signup';
  app.innerHTML = `
    <main class="auth-layout">
      <section class="auth-art">
        <a class="brand" href="#" aria-label="Dynamik home"><span class="brand-mark">✳</span><span>dynamik</span></a>
        <div class="art-copy"><span class="eyebrow"><i></i> YOUR IMAGINATION, UNLIMITED</span><h1>Make the<br>unimaginable<span class="purple-dot">.</span></h1><p>One idea is all it takes. Create striking images and cinematic videos with a little help from AI.</p></div>
        <div class="art-image"><div class="art-image-shade"></div><span class="art-caption">A new world, just a prompt away.</span><span class="art-credit">DYNAMIK / VISUAL STUDY 001</span></div>
        <div class="auth-foot"><span>© 2026 Dynamik Studio</span><span>Made for curious minds <b>✳</b></span></div>
      </section>
      <section class="auth-panel"><div class="auth-mobile-brand"><span class="brand-mark">✳</span> dynamik</div>
        <div class="auth-box"><div class="auth-heading"><span class="eyebrow">${signup ? 'START CREATING' : 'WELCOME BACK'}</span><h2>${signup ? 'Create your account' : 'Good to see you again.'}</h2><p>${signup ? 'Your next big idea starts right here.' : 'Pick up right where your imagination left off.'}</p></div>
          <form id="auth-form" data-mode="${mode}" novalidate>
            ${signup ? '<label for="name">Your name</label><div class="input-wrap"><span class="input-icon">◉</span><input id="name" name="name" autocomplete="name" placeholder="Alex Morgan" required></div>' : ''}
            <label for="email">Email address</label><div class="input-wrap"><span class="input-icon">✉</span><input id="email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required></div>
            <label for="password">Password</label><div class="input-wrap"><span class="input-icon">⌑</span><input id="password" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="${signup ? 'At least 8 characters' : 'Your password'}" required><button type="button" class="password-toggle" aria-label="Show password">◉</button></div>
            <div class="form-error" id="form-error" role="alert"></div>
            <button class="button button-primary auth-submit" type="submit">${signup ? 'Create account' : 'Log in'} <span>↗</span></button>
          </form>
          <div class="auth-switch">${signup ? 'Already have an account?' : 'New to Dynamik?'} <button class="text-button" data-auth-mode="${signup ? 'login' : 'signup'}">${signup ? 'Log in' : 'Create an account'}</button></div>
          <p class="auth-terms">By continuing, you agree to our <a href="#">Terms of Service</a> and <a href="#">Privacy Policy</a>.</p>
        </div><div class="auth-bottom">A creative playground for everyone <span>✦</span></div>
      </section>
    </main>`;
  document.querySelector('#auth-form').addEventListener('submit', handleAuth);
  document.querySelector('[data-auth-mode]').addEventListener('click', e => renderAuth(e.currentTarget.dataset.authMode));
  document.querySelector('.password-toggle').addEventListener('click', e => { const input = document.querySelector('#password'); input.type = input.type === 'password' ? 'text' : 'password'; e.currentTarget.textContent = input.type === 'password' ? '◉' : '◎'; });
}

function handleAuth(event) {
  event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const mode = form.dataset.mode;
  const email = String(data.get('email') || '').trim().toLowerCase(); const password = String(data.get('password') || ''); const error = document.querySelector('#form-error');
  if (!/^\S+@\S+\.\S+$/.test(email)) { error.textContent = 'Enter a valid email address.'; return; }
  if (password.length < 8) { error.textContent = 'Your password must be at least 8 characters.'; return; }
  const users = getUsers();
  if (mode === 'signup') {
    if (users[email]) { error.textContent = 'An account with this email already exists. Log in instead.'; return; }
    const user = { name: String(data.get('name') || '').trim(), email };
    if (user.name.length < 2) { error.textContent = 'Please enter your name.'; return; }
    users[email] = { ...user, password }; localStorage.setItem(USERS_KEY, JSON.stringify(users)); saveSession(user);
  } else {
    if (!users[email] || users[email].password !== password) { error.textContent = 'That email and password combination wasn’t recognized.'; return; }
    saveSession({ name: users[email].name, email });
  }
  state.page = 'home'; renderApp();
}

function navItem(page, icon, label, active = false) { return `<button class="nav-link ${active ? 'active' : ''}" data-page="${page}"><span class="nav-icon">${icon}</span><span>${label}</span>${page === 'announcements' ? '<span class="nav-count">2</span>' : ''}</button>`; }
function renderApp() {
  const user = state.user;
  app.innerHTML = `<div class="app-shell">
    <aside class="sidebar"><a class="brand" href="#" data-page="home"><span class="brand-mark">✳</span><span>dynamik</span></a>
      <div class="workspace-switch"><span class="workspace-avatar">${initials(user.name)}</span><span class="workspace-text"><b>${escapeHTML(user.name)}’s studio</b><small>Free workspace</small></span><span class="chevron">⌄</span></div>
      <div class="nav-label">WORKSPACE</div><nav>${navItem('home','⌂','Home',state.page==='home')}${navItem('image','▧','Image creator',state.page==='image')}${navItem('video','▶','Video creator',state.page==='video')}${navItem('gallery','▦','My creations',state.page==='gallery')}</nav>
      <div class="nav-label second-label">YOUR SPACE</div><nav>${navItem('announcements','◈','Announcements',state.page==='announcements')}${navItem('settings','⚙','Profile settings',state.page==='settings')}</nav>
      <div class="sidebar-bottom"><div class="upgrade-card"><span class="upgrade-spark">✦</span><b>Ideas have no limits.</b><p>Unlock more generations and bring every idea to life.</p><button class="upgrade-link" data-page="plans">Explore plans <span>↗</span></button></div><div class="user-menu"><div class="user-avatar">${initials(user.name)}</div><div class="user-meta"><b>${escapeHTML(user.name)}</b><small>${escapeHTML(user.email)}</small></div><button class="more-button" id="logout" aria-label="Log out">···</button></div></div>
    </aside>
    <main class="main-area"><header class="topbar"><div class="breadcrumb"><span>Studio</span><span class="breadcrumb-sep">/</span><b>${pageTitle()}</b></div><div class="top-actions"><button class="icon-button" data-page="announcements" aria-label="Notifications">♧<i></i></button><button class="help-button">? <span>Help center</span></button></div></header><div class="page-content">${pageContent()}</div></main>
  </div>${state.notice ? `<div class="toast">✦ &nbsp;${escapeHTML(state.notice)}</div>` : ''}`;
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => { state.page = button.dataset.page; renderApp(); }));
  document.querySelector('#logout').addEventListener('click', () => { localStorage.removeItem(SESSION_KEY); state.user = null; renderAuth('login'); });
  document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { state.mode = button.dataset.mode; state.page = state.mode; renderApp(); }));
  document.querySelectorAll('[data-style]').forEach(button => button.addEventListener('click', () => { state.style = button.dataset.style; document.querySelectorAll('[data-style]').forEach(el => el.classList.toggle('selected', el === button)); }));
  document.querySelectorAll('[data-aspect]').forEach(button => button.addEventListener('click', () => { state.aspect = button.dataset.aspect; document.querySelectorAll('[data-aspect]').forEach(el => el.classList.toggle('selected', el === button)); }));
  const prompt = document.querySelector('#prompt'); if (prompt) { prompt.value = state.prompt; prompt.addEventListener('input', () => state.prompt = prompt.value); }
  const form = document.querySelector('#generate-form'); if (form) form.addEventListener('submit', handleGenerate);
  document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => { state.prompt = button.dataset.prompt; state.page = button.dataset.kind || state.page; renderApp(); document.querySelector('#prompt')?.focus(); }));
  document.querySelectorAll('[data-setting]').forEach(input => input.addEventListener('change', () => toast('Your profile settings have been saved.')));
}
function pageTitle() { return ({home:'Home',image:'Image creator',video:'Video creator',gallery:'My creations',announcements:'Announcements',settings:'Profile settings',plans:'Your plan'})[state.page] || 'Home'; }
function pageContent() {
  if (state.page === 'settings') return settingsPage();
  if (state.page === 'announcements') return announcementsPage();
  if (state.page === 'gallery') return galleryPage();
  if (state.page === 'plans') return plansPage();
  return creatorPage(state.page === 'video' ? 'video' : state.page === 'image' ? 'image' : state.mode, state.page === 'home');
}
function creatorPage(mode, home) {
  const video = mode === 'video'; state.mode = mode;
  return `<section class="welcome-row"><div><div class="eyebrow"><i></i> YOUR CREATIVE STUDIO</div><h1>Hello, ${escapeHTML(userFirstName())} <span class="wave">✳</span></h1><p class="welcome-subtitle">What should we make today?</p></div><div class="credits-pill"><span>✦</span> <b>12</b> free credits <button class="info-dot" title="Credits are used for each generation">i</button></div></section>
    <section class="creator-card"><div class="creator-heading"><div><span class="eyebrow">THE ONLY LIMIT IS YOUR IMAGINATION</span><h2>Make something <span>impossible.</span></h2></div><span class="beta-pill"><i></i> CREATION STUDIO</span></div>
      <div class="mode-switch"><button data-mode="image" class="${video?'':'selected'}"><span>▧</span> Image</button><button data-mode="video" class="${video?'selected':''}"><span>▶</span> Video</button><span class="mode-note">${video ? 'Turn a thought into motion.' : 'From a thought to a work of art.'}</span></div>
      <form id="generate-form"><label class="prompt-label" for="prompt">DESCRIBE YOUR ${video?'VIDEO':'IMAGE'}</label><div class="prompt-wrap"><textarea id="prompt" maxlength="600" placeholder="${video?'A cinematic shot of a lone astronaut walking through a field of glowing wildflowers, the camera slowly drifting closer...':'A tiny glass greenhouse on the moon, filled with wildflowers, soft earthshine, dreamy cinematic lighting...'}"></textarea><div class="prompt-tools"><button type="button" class="prompt-hint" title="Prompt ideas">✧ <span>Need inspiration?</span></button><span class="character-count"><span id="char-count">${state.prompt.length}</span> / 600</span></div></div>
      <div class="options-row"><div class="option-group"><span class="option-label">STYLE</span><div class="select-wrap"><span>✧</span><select id="style-select" aria-label="Style">${['Cinematic','Photorealistic','Anime','3D cartoon','Illustration','Dreamlike'].map(s=>`<option ${state.style===s?'selected':''}>${s}</option>`).join('')}</select><span class="select-arrow">⌄</span></div></div><div class="option-group"><span class="option-label">${video?'DURATION':'ASPECT RATIO'}</span><div class="select-wrap"><span>${video?'◷':'▱'}</span><select id="aspect-select" aria-label="${video?'Duration':'Aspect ratio'}">${(video?['5 seconds','10 seconds']:['Landscape','Square','Portrait']).map(s=>`<option ${state.aspect===s?'selected':''}>${s}</option>`).join('')}</select><span class="select-arrow">⌄</span></div></div><div class="option-group quality-group"><span class="option-label">QUALITY</span><div class="quality-select"><button class="quality-choice selected">Standard</button><button class="quality-choice" type="button" title="Pro quality coming soon">HD <span class="tiny-lock">⌑</span></button></div></div><button class="button button-primary generate-button" type="submit"><span>✦</span> Generate ${video?'video':'image'} <span class="button-arrow">↗</span></button></div>
      </form><div class="creator-footnote"><span>✦</span> Each generation uses 2 credits <span class="footnote-divider">·</span> Your creations are private</div></section>
      ${home ? `<section class="inspiration-section"><div class="section-heading"><div><span class="eyebrow">A LITTLE INSPIRATION</span><h3>Start with a spark</h3></div><button class="subtle-link" data-page="gallery">Explore creations <span>↗</span></button></div><div class="inspiration-grid">${imageSamples.slice(0,3).map((item,i)=>`<button class="inspiration-card" data-prompt="${['A dreamlike cinematic landscape at golden hour, soft clouds rolling over a quiet valley','An ethereal night sky filled with luminous stars and violet nebulae','An otherworldly cosmic scene, vivid colors, intricate details'][i]}"><img src="${item.url}" alt="${item.title}" loading="lazy"><span class="inspiration-overlay"><b>${item.title}</b><small>${item.kind}</small><i>↗</i></span></button>`).join('')}</div></section>` : `<section class="inspiration-section"><div class="section-heading"><div><span class="eyebrow">A LITTLE INSPIRATION</span><h3>Try a different style</h3></div><button class="subtle-link" data-page="home">Back to home <span>↗</span></button></div><div class="style-chips">${['Cinematic','Photorealistic','Anime','3D cartoon','Illustration','Dreamlike'].map(s=>`<button data-style="${s}" class="style-chip ${state.style===s?'selected':''}">${s}</button>`).join('')}</div><div class="mini-note">Write a prompt, pick a style, and your next idea is yours to shape.</div></section>`}`;
}
function userFirstName() { return (state.user?.name || 'Creator').trim().split(/\s+/)[0]; }
function handleGenerate(event) {
  event.preventDefault(); const value = document.querySelector('#prompt').value.trim();
  if (!value) { document.querySelector('#prompt').focus(); toast('Add a description first so we know what to create.'); return; }
  state.prompt = value;
  const button = document.querySelector('.generate-button'); button.disabled = true; button.innerHTML = '<span class="spinner"></span> Preparing your preview…';
  setTimeout(() => { state.page = 'gallery'; state.notice = 'Preview created. Connect an AI provider to generate original media.'; renderApp(); }, 850);
}
function galleryPage() {
  const hasSaved = JSON.parse(localStorage.getItem('dynamik-creations') || '[]');
  return `<div class="page-intro"><div><span class="eyebrow">YOUR CREATIVE ARCHIVE</span><h1>My creations</h1><p>Everything you’ve imagined, all in one place.</p></div><button class="button button-primary" data-page="image">✦ Create something</button></div>${hasSaved.length ? `<div class="gallery-grid">${hasSaved.map(item=>creationCard(item)).join('')}</div>` : `<div class="empty-state"><div class="empty-orbit">✳</div><h2>Your gallery is a blank canvas.</h2><p>When you create something, it’ll find a home here.</p><button class="button button-primary" data-page="image">Make your first creation <span>↗</span></button><div class="gallery-samples">${imageSamples.slice(0,3).map(x=>`<img src="${x.url}" alt="${x.title}" loading="lazy">`).join('')}</div><span class="sample-caption">A few ideas to get you started</span></div>`}`;
}
function creationCard(item) { return `<article class="creation-card"><div class="creation-image">${item.mode==='video'?'<span class="play-overlay">▶</span>':''}<img src="${item.url}" alt="${escapeHTML(item.prompt)}"></div><div class="creation-meta"><b>${escapeHTML(item.prompt.slice(0,50))}${item.prompt.length>50?'…':''}</b><small>${escapeHTML(item.style)} · ${item.mode==='video'?'Video':'Image'} · Preview</small></div></article>`; }
function settingsPage() { return `<div class="page-intro"><div><span class="eyebrow">MAKE YOURSELF AT HOME</span><h1>Profile settings</h1><p>Manage your personal details and preferences.</p></div></div><section class="settings-card"><div class="settings-avatar">${initials(state.user.name)}</div><div class="settings-form"><div class="setting-heading"><h2>Personal information</h2><p>Your account details.</p></div><label>Display name</label><input class="setting-input" data-setting value="${escapeHTML(state.user.name)}"><label>Email address</label><input class="setting-input muted-input" value="${escapeHTML(state.user.email)}" disabled><div class="settings-divider"></div><div class="setting-heading"><h2>Account</h2><p>You’re currently on the free plan.</p></div><button class="setting-action" id="settings-logout">Log out of Dynamik <span>↗</span></button></div></section>`; }
function announcementsPage() { return `<div class="page-intro"><div><span class="eyebrow">WHAT’S NEW</span><h1>Announcements</h1><p>Fresh ideas, features, and news from the studio.</p></div></div><div class="announcement-list"><article class="announcement"><span class="announcement-icon">✦</span><div><span class="eyebrow">A NOTE FROM THE TEAM · DEC 06</span><h2>Welcome to your creative playground.</h2><p>Dynamik is just getting started. We’re building a space where anyone can turn an idea into something wonderful. Keep an eye out for new creation tools and styles.</p><span class="announcement-tag">THE BEGINNING</span></div></article><article class="announcement"><span class="announcement-icon">✧</span><div><span class="eyebrow">CREATOR TIP · JUST FOR YOU</span><h2>A good prompt is a tiny story.</h2><p>Describe the subject, setting, lighting, and mood. Instead of “a mountain,” try “a solitary mountain peak above a sea of clouds at blue hour, shot on film.”</p><span class="announcement-tag">PROMPTING 101</span></div></article></div>`; }
function plansPage() { return `<div class="page-intro"><div><span class="eyebrow">ROOM TO DREAM BIGGER</span><h1>Your plan</h1><p>Every great idea deserves the space to grow.</p></div></div><section class="plan-card"><span class="plan-spark">✦</span><span class="eyebrow">YOUR CURRENT PLAN</span><h2>Free <span>forever curious.</span></h2><p>Explore your creative potential with 12 starter credits. More plans are on their way.</p><div class="plan-divider"></div><div class="plan-feature">✓ &nbsp; Image and video creation previews</div><div class="plan-feature">✓ &nbsp; A personal creative gallery</div><button class="button button-secondary" disabled>More plans coming soon</button></section>`; }

function wirePageSpecific() {
  const count = document.querySelector('#prompt'); if (count) count.addEventListener('input', () => { document.querySelector('#char-count').textContent = count.value.length; });
  const style = document.querySelector('#style-select'); if (style) style.addEventListener('change', () => state.style = style.value);
  const aspect = document.querySelector('#aspect-select'); if (aspect) aspect.addEventListener('change', () => state.aspect = aspect.value);
  const logout = document.querySelector('#settings-logout'); if (logout) logout.addEventListener('click', () => { localStorage.removeItem(SESSION_KEY); state.user = null; renderAuth('login'); });
  const hint = document.querySelector('.prompt-hint'); if (hint) hint.addEventListener('click', () => { state.prompt = state.mode === 'video' ? 'A cinematic tracking shot of a tiny explorer discovering a glowing forest, fireflies drifting through the air, magical realism, rich violet and teal light' : 'A tiny glass greenhouse on the moon, filled with wildflowers, soft earthshine, dreamy cinematic lighting, intricate details'; renderApp(); document.querySelector('#prompt')?.focus(); });
}
const oldRenderApp = renderApp;
renderApp = function() { oldRenderApp(); wirePageSpecific(); };
function init() { try { state.user = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { state.user = null; } if (state.user) renderApp(); else renderAuth('signup'); }
init();
