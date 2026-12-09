(() => {
  'use strict';
  const labels = {
    ru: {
      title: 'Партнёрство', fields: ['Страна', 'Платформа', 'Предложение'], command: 'Команда',
      help: 'Enter — ответить · /back — назад · /home — на главную',
      greeting: 'Здравствуйте!', required: 'Введите ответ.', newline: 'Shift+Enter — новая строка.',
      ready: 'Черновик готов. Завершите отправку в почтовом приложении.',
      copyHint: '/copy — скопировать письмо.', copied: 'Текст письма скопирован.',
      manual: 'Текст письма выделен. Скопируйте его с клавиатуры.',
      offline: 'Для обсуждения партнёрства укажите в письме страну, платформу и предложение.'
    },
    en: {
      title: 'Partnership', fields: ['Country', 'Platform', 'Proposal'], command: 'Command',
      help: 'Enter to reply · /back to edit · /home to return',
      greeting: 'Hello,', required: 'Enter a response.', newline: 'Shift+Enter for a new line.',
      ready: 'Your draft is ready. Finish sending it in your email app.',
      copyHint: 'Use /copy to copy the email.', copied: 'Email text copied.',
      manual: 'The email text is selected. Copy it using your keyboard.',
      offline: 'To discuss a partnership, include your country, platform and proposal in an email.'
    }
  };

  function terminal(lang, email, interactive = false) {
    const t = labels[lang];
    return `<main class="partnership-shell"><div class="partnership-layout">
      <section class="partnership-console" aria-labelledby="terminal-title">
        <h1 class="sr-only" id="terminal-title">${t.title}</h1>
        ${window.IRI_TERMINAL_LOGO}
        ${interactive ? `<p class="terminal-help" aria-hidden="true"></p><span class="sr-only" id="terminal-help"></span>
        <div class="terminal-history"></div>
        <div class="terminal-prompt">
          <label class="terminal-question" for="terminal-input"></label>
          <div class="terminal-editor">
            <div class="terminal-mirror" aria-hidden="true"><span class="terminal-before"></span><i class="terminal-cursor"></i><span class="terminal-after"></span></div>
            <textarea class="terminal-input" id="terminal-input" rows="1" autocomplete="off" aria-describedby="terminal-help"></textarea>
          </div>
        </div><p class="sr-only terminal-status" role="status"></p>` :
        `<p class="terminal-offline">${t.offline} ${email}</p>`}
      </section>
      <div class="partnership-earth" aria-hidden="true">${window.IRI_TERMINAL_EARTH}</div>
    </div></main>`;
  }

  window.IRI_PARTNERSHIP = {page:terminal, labels};
  if (typeof document === 'undefined') return;
  const root = document.getElementById('app');
  const lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  const t = labels[lang];
  const {contactEmail: email, subjectRu, subjectEn} = document.body.dataset;
  const subject = lang === 'en' ? subjectEn : subjectRu;
  document.documentElement.lang = lang;
  document.title = t.title + (lang === 'en' ? ' · IRI' : ' · ИРИ');
  root.innerHTML = terminal(lang, email, true);
  window.IRI_TERMINAL_EARTH_MOUNT(root.querySelector('.terminal-earth'));

  const input = root.querySelector('#terminal-input');
  const question = root.querySelector('.terminal-question');
  const help = root.querySelector('.terminal-help');
  const accessibleHelp = root.querySelector('#terminal-help');
  const history = root.querySelector('.terminal-history');
  const status = root.querySelector('.terminal-status');
  const mirror = root.querySelector('.terminal-mirror');
  const before = mirror.querySelector('.terminal-before');
  const after = mirror.querySelector('.terminal-after');
  const answers = ['', '', ''];
  let step = 0;
  const animations = new WeakMap();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function typeLine(element, text) {
    cancelAnimationFrame(animations.get(element));
    if (reduced.matches || document.body.classList.contains('quiet')) {
      element.textContent = text;
      return;
    }
    const start = performance.now();
    function draw(now) {
      const length = Math.min(text.length, 1 + Math.floor((now - start) / 14));
      element.textContent = text.slice(0, length);
      if (length < text.length) animations.set(element, requestAnimationFrame(draw));
    }
    draw(start);
  }

  function syncCaret() {
    const caret = input.selectionDirection === 'backward' ? input.selectionStart : input.selectionEnd;
    before.textContent = input.value.slice(0, caret);
    after.textContent = input.value.slice(caret) || '\u200b';
    mirror.scrollTop = input.scrollTop;
    mirror.scrollLeft = input.scrollLeft;
  }

  function sizeEditor() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
    syncCaret();
  }

  function showStep(message = '') {
    const done = step === t.fields.length;
    const field = done ? t.command : t.fields[step];
    const hint = step === 2 ? t.newline + ' ' + t.help : t.help;
    if (accessibleHelp.textContent !== hint) {
      accessibleHelp.textContent = hint;
      typeLine(help, hint);
    }
    history.replaceChildren();
    for (let i = 0; i < step; i++) {
      const line = document.createElement('p');
      line.className = 'terminal-entry';
      const name = document.createElement('strong');
      name.textContent = t.fields[i] + ' › ';
      line.append(name, answers[i]);
      history.append(line);
    }
    if (done) {
      const receipt = document.createElement('p');
      receipt.className = 'terminal-receipt';
      receipt.textContent = t.ready + ' ' + email + ' · ' + t.copyHint;
      history.append(receipt);
    }
    // Announce the whole prompt once while the visible label types itself.
    const prompt = message ? message + ' ' + field : field;
    status.textContent = (done ? t.ready + ' ' + t.copyHint + ' ' : '') + prompt;
    input.setAttribute('aria-label', field);
    input.enterKeyHint = step < 2 ? 'next' : 'go';
    input.autocomplete = ['country-name', 'organization', 'off', 'off'][step];
    input.value = done ? '' : answers[step];
    input.setSelectionRange(input.value.length, input.value.length);
    typeLine(question, prompt);
    sizeEditor();
  }

  const emailText = () => [
    t.greeting, '', t.fields[0] + ' — ' + answers[0],
    t.fields[1] + ' — ' + answers[1], '', t.fields[2], answers[2]
  ].join('\n');

  async function copyDraft() {
    const text = emailText();
    try {
      await navigator.clipboard.writeText(text);
      if (step === answers.length) showStep(t.copied);
    } catch {
      if (step !== answers.length) return;
      showStep(t.manual);
      input.value = text;
      sizeEditor();
      input.focus();
      input.select();
    }
  }

  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
    if (event.shiftKey && step === 2) return;
    event.preventDefault();
    const text = input.value.trim();
    const command = text.toLowerCase();
    if (command === '/home') { window.location.href = 'index.html?lang=' + lang + '#top'; return; }
    if (command === '/back') {
      step = Math.max(0, step - 1);
      showStep();
      return;
    }
    if (step === answers.length) {
      if (command === '/copy') void copyDraft();
      else showStep(t.copyHint);
      return;
    }
    if (!text) { showStep(t.required); return; }
    answers[step] = step < 2 ? text.replace(/\s*\n\s*/g, ' ') : text;
    step++;
    showStep();
    if (step === answers.length) {
      const body = encodeURIComponent(emailText().replace(/\r?\n/g, '\r\n'));
      window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + body;
    }
  });

  input.addEventListener('input', sizeEditor);
  input.addEventListener('select', syncCaret);
  input.addEventListener('scroll', syncCaret);
  document.addEventListener('selectionchange', syncCaret);
  window.addEventListener('resize', sizeEditor);
  showStep();
  // Wait for the shared gate to release #app before focusing the keyboard prompt.
  requestAnimationFrame(() => { if (!root.inert) input.focus({preventScroll:true}); });
})();
