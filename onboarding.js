(() => {
  const USERS_KEY = 'dynamik-users';
  const SESSION_KEY = 'dynamik-session';
  const answers = { reason: [], use: [] };
  let currentStep = 1;
  let activeUser = null;

  function usersFromStorage() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || '{}'); }
    catch { return {}; }
  }
  function escapeText(value = '') {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function showFormError(message) {
    const error = document.querySelector('#form-error');
    if (error) error.textContent = message;
  }

  // Capture before the prototype's form handler so first-time signup can enter onboarding.
  document.addEventListener('submit', event => {
    if (!event.target.matches('#auth-form')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const form = event.target;
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim().toLowerCase();
    const password = String(data.get('password') || '');
    const users = usersFromStorage();

    if (!/^\S+@\S+\.\S+$/.test(email)) return showFormError('Enter a valid email address.');
    if (password.length < 8) return showFormError('Your password must be at least 8 characters.');

    if (form.dataset.mode === 'signup') {
      if (users[email]) return showFormError('An account with this email already exists. Log in instead.');
      const name = String(data.get('name') || '').trim();
      if (name.length < 2) return showFormError('Please enter your name.');
      activeUser = { name, email };
      users[email] = { ...activeUser, password, onboardingCompleted: false };
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      localStorage.setItem(SESSION_KEY, JSON.stringify(activeUser));
      beginOnboarding();
      return;
    }

    const account = users[email];
    if (!account || account.password !== password) return showFormError('That email and password combination wasn’t recognized.');
    activeUser = { name: account.name, email: account.email };
    localStorage.setItem(SESSION_KEY, JSON.stringify(activeUser));
    if (account.onboardingCompleted === false) {
      beginOnboarding();
      return;
    }
    // Existing members go straight to their dashboard; only new accounts see onboarding.
    window.location.reload();
  }, true);

  function beginOnboarding() {
    answers.reason = [];
    answers.use = [];
    currentStep = 1;
    document.querySelector('#app').innerHTML = `
      <main class="onboarding-screen">
        <header class="onboarding-top"><a class="brand" href="#"><span class="brand-mark">✳</span><span>dynamik</span></a><span class="onboarding-step-label">A QUICK INTRO · 2 QUESTIONS</span></header>
        <div class="onboarding-loading" aria-live="polite"><div class="loading-content"><div class="loading-mark">✳</div><p>Setting up your creative space</p><div class="loading-dots"><i></i><i></i><i></i></div></div></div>
        <section class="onboarding-main" id="onboarding-content"></section>
        <footer class="onboarding-bottom"><span>✦</span> Your creative journey starts here <span>✦</span></footer>
      </main>`;
    window.setTimeout(renderStep, 1250);
  }

  const questions = {
    reason: {
      title: 'What brings you to Dynamik?',
      subtitle: 'Pick all the reasons that feel right.',
      choices: [
        ['spark','✧','Just exploring','I’m curious about what AI can create.'],
        ['create','✦','Creative inspiration','Help me bring ideas to life.'],
        ['social','◎','Social media content','Make posts, thumbnails, and more.'],
        ['work','◈','Work or my business','Create visuals for projects and brands.'],
        ['story','▤','Stories and worlds','Visualize characters, scenes, and stories.'],
        ['other','♡','A little bit of everything','I want to experiment and have fun.']
      ]
    },
    use: {
      title: 'What would you like to create?',
      subtitle: 'Choose everything you want to make.',
      choices: [
        ['images','▧','AI images','Art, illustrations, portraits, and more.'],
        ['videos','▶','AI videos','Short clips, scenes, and motion.'],
        ['both','✦','A bit of both','Images and videos for my ideas.'],
        ['styles','◉','Explore different styles','Photorealistic, anime, cartoons, and more.']
      ]
    }
  };

  function renderStep() {
    const root = document.querySelector('#onboarding-content');
    if (!root || !activeUser) return;
    const key = currentStep === 1 ? 'reason' : 'use';
    const question = questions[key];
    root.innerHTML = `
      <div class="onboarding-greeting"><span class="eyebrow"><i></i> WELCOME TO YOUR CREATIVE STUDIO</span><h1>Hello, ${escapeText(activeUser.name)} <span class="wave-name" aria-label="wave">✳</span></h1><p>We’re glad you’re here. Let’s make this space yours.</p></div>
      <div class="onboarding-progress" aria-label="Question ${currentStep} of 2"><span class="${currentStep === 1 ? 'active' : ''}"></span><span class="${currentStep === 2 ? 'active' : ''}"></span></div>
      <section class="onboarding-card"><div class="onboarding-card-head"><div><h2>${question.title}</h2><p>${question.subtitle}</p></div><span class="onboarding-step-count">0${currentStep} / 02</span></div>
        <div class="onboarding-options">${question.choices.map(([id, icon, title, detail]) => `<button type="button" class="onboarding-option ${answers[key].includes(id) ? 'selected' : ''}" data-answer-group="${key}" data-answer="${id}" aria-pressed="${answers[key].includes(id)}"><span class="onboarding-option-icon">${icon}</span><span class="onboarding-option-copy"><b>${title}</b><small>${detail}</small></span><span class="option-check">✓</span></button>`).join('')}</div>
        <div class="onboarding-error" id="onboarding-error" role="alert"></div><div class="onboarding-actions">${currentStep === 2 ? '<button type="button" class="onboarding-back" id="onboarding-back">← Back</button>' : '<button type="button" class="onboarding-skip" id="onboarding-skip">Skip for now</button>'}<button type="button" class="button button-primary onboarding-continue" id="onboarding-continue">${currentStep === 1 ? 'Continue' : 'Finish setup'} <span>↗</span></button></div>
      </section>`;
    root.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
      const group = button.dataset.answerGroup;
      const answer = button.dataset.answer;
      answers[group] = answers[group].includes(answer) ? answers[group].filter(item => item !== answer) : [...answers[group], answer];
      button.classList.toggle('selected', answers[group].includes(answer));
      button.setAttribute('aria-pressed', String(answers[group].includes(answer)));
    }));
    root.querySelector('#onboarding-continue').addEventListener('click', () => {
      if (!answers[key].length) {
        root.querySelector('#onboarding-error').textContent = 'Choose at least one option, or skip for now.';
        return;
      }
      if (currentStep === 1) { currentStep = 2; renderStep(); }
      else finishOnboarding();
    });
    root.querySelector('#onboarding-skip')?.addEventListener('click', finishOnboarding);
    root.querySelector('#onboarding-back')?.addEventListener('click', () => { currentStep = 1; renderStep(); });
  }

  function finishOnboarding() {
    const users = usersFromStorage();
    if (users[activeUser.email]) {
      users[activeUser.email].onboardingCompleted = true;
      users[activeUser.email].onboarding = { reasons: answers.reason, intendedUses: answers.use, completedAt: new Date().toISOString() };
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(activeUser));
    document.querySelector('#app').innerHTML = '<div class="onboarding-loading"><div class="loading-content"><div class="loading-mark">✳</div><p>Your studio is ready</p><div class="loading-dots"><i></i><i></i><i></i></div></div></div>';
    window.setTimeout(() => window.location.reload(), 700);
  }
})();
