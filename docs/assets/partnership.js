(() => {
  'use strict';
  const labels = {
    ru: {
      title: 'Обсудить партнёрство', back: 'Назад', navigation: 'Навигация', language: 'Язык',
      intro: 'Учебный проект. Укажите тестовый адрес почты.',
      format: 'Формат', formatHint: 'Выберите формат',
      country: 'Страна', countryHint: 'Выберите или введите',
      project: 'Проект', undecided: 'Пока не выбран', suggest: 'Подберите проект',
      email: 'Почта', message: 'Добавить комментарий', optional: 'необязательно',
      hints: {
        '': 'Что вы предлагаете сделать вместе?',
        distribution: 'Где, когда и для какой аудитории вы планируете показ?',
        production: 'Что вы хотите снять вместе и какую часть работы возьмёте на себя?',
        support: 'Какой этап проекта вы готовы поддержать и чем можете помочь?',
        media: 'Где вы можете рассказать о проекте и кто ваша аудитория?'
      },
      agree: 'Соглашаюсь на', policy: 'обработку данных', purpose: 'для рассмотрения заявки',
      newTab: 'в новой вкладке', send: 'Отправить заявку', sending: 'Отправляем…',
      received: 'Заявка принята', confirmation: 'Мы сохранили заявку в таблице учебного проекта. В ИРИ она не поступит.',
      finish: 'Завершить', noScript: 'Чтобы заполнить заявку, включите JavaScript в браузере.',
      noEndpoint: 'Отправка пока не подключена. Вы можете скопировать заявку.',
      failed: 'Сервер не подтвердил приём заявки. Проверьте соединение и повторите отправку.',
      copy: 'Скопировать заявку', copied: 'Текст скопирован. Заявка не отправлена.',
      manual: 'Скопируйте выделенный текст вручную.', draft: 'Текст заявки'
    },
    en: {
      title: 'Discuss a partnership', back: 'Back', navigation: 'Navigation', language: 'Language',
      intro: 'Student project. Please use a test email address.',
      format: 'Format', formatHint: 'Choose a format',
      country: 'Country', countryHint: 'Choose or type',
      project: 'Project', undecided: 'Undecided', suggest: 'Suggest a project',
      email: 'Email', message: 'Add a comment', optional: 'optional',
      hints: {
        '': 'What would you like to work on together?',
        distribution: 'Where and when would you screen the project? Who is it for?',
        production: 'What would you like to produce together? What would your team do?',
        support: 'Which stage of the project could you support, and how?',
        media: 'Where would you cover the project and who would you reach?'
      },
      agree: 'I agree to the', policy: 'processing of my data', purpose: 'to review this request',
      newTab: 'opens in a new tab', send: 'Submit request', sending: 'Sending…',
      received: 'Request received', confirmation: 'We saved your request to the student project spreadsheet. It will not be sent to IRI.',
      finish: 'Finish', noScript: 'Enable JavaScript in your browser to fill in the form.',
      noEndpoint: 'Submissions are not connected yet. You can copy your request.',
      failed: 'The server did not confirm receipt. Check your connection and try again.',
      copy: 'Copy request', copied: 'Text copied. The request has not been submitted.',
      manual: 'Copy the selected text manually.', draft: 'Request text'
    }
  };

  function locations(lang) {
    const {pilot, markets, practices} = window.IRI_CONTENT[lang].roadmap;
    return [...pilot, ...markets, ...practices].map(({id, name, market}) => ({id, name:market || name}));
  }

  const formatLine = (lang, title) => labels[lang].format + ' — ' + title;

  // The spreadsheet stores the format and the note in one 1,500-character field.
  // Reserve enough room for every option so language changes never cut the note.
  function commentLimit() {
    const lengths = Object.keys(labels).flatMap(lang =>
      window.IRI_CONTENT[lang].partnership.formats.map(({title}) => formatLine(lang, title).length));
    return 1500 - Math.max(...lengths) - 1;
  }

  function page(lang, _email, interactive = false) {
    const t = labels[lang];
    const {projects, partnership} = window.IRI_CONTENT[lang];
    const titles = projects.items.filter(item => !item.projectId).sort((a,b) => a.title.localeCompare(b.title, lang));
    const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const picker = (name, empty, items, required = false) => `<div class="request-field">
                <label for="request-${name}">${t[name]}</label>
                <div class="request-picker">
                  <select name="${name}" id="request-${name}"${required ? ' required' : ''}>
                    <option value="">${empty}</option>
                    ${items.map(item => `<option value="${esc(item.id)}">${esc(item.title)}</option>`).join('')}
                  </select>
                  <span aria-hidden="true" class="request-selection"></span>
                </div>
              </div>`;
    return `<main class="partnership-shell"><div class="partnership-layout">
      <nav class="terminal-nav" aria-label="${t.navigation}">
        <a class="region-back" href="index.html?lang=${lang}#top"><span aria-hidden="true">←</span> ${t.back}</a>${interactive ? `
        <div class="request-languages" role="group" aria-label="${t.language}">
          ${['ru','en'].map(code => `<button type="button" lang="${code}" data-language="${code}" aria-label="${code === 'ru' ? 'Русский' : 'English'}" aria-pressed="${lang === code}">${code.toUpperCase()}</button>`).join('')}
        </div>` : ''}
      </nav>
      <section class="partnership-console">
        ${window.IRI_TERMINAL_LOGO}
        <div class="terminal-prompt">
          <h1>${t.title}</h1>
          <p class="terminal-help">${t.intro}</p>
          ${interactive ? `<form id="request-form" method="post">
            <fieldset disabled>
              <legend class="sr-only">${t.title}</legend>
              ${picker('format', t.formatHint, partnership.formats, true)}
              <div class="request-field">
                <label for="request-country">${t.country}</label>
                <input name="country" type="text" id="request-country" enterkeyhint="next" list="request-locations" autocomplete="off" maxlength="100" required pattern=".*\\S.*" placeholder="${t.countryHint}">
                <datalist id="request-locations">
                  ${locations(lang).map(place => `<option value="${esc(place.name)}"></option>`).join('')}
                </datalist>
              </div>
              ${picker('project', t.undecided, titles)}
              <div class="request-field">
                <label for="request-email">${t.email}</label>
                <input name="email" type="email" id="request-email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" pattern="[^\\s@]+@[^\\s@]+\\.[^\\s@]+" placeholder="name@example.org" required>
              </div>
              <details class="request-message">
                <summary>${t.message}<span class="sr-only"> (${t.optional})</span></summary>
                <textarea name="message" id="request-message" aria-label="${t.message}" rows="3" maxlength="${commentLimit()}"></textarea>
              </details>
              <label class="request-consent">
                <input name="consent" type="checkbox" required>
                <span>${t.agree} <a href="privacy.html?lang=${lang}" target="_blank" rel="noopener">${t.policy}<span class="sr-only"> (${t.newTab})</span></a> ${t.purpose}.</span>
              </label>
              <p class="request-unavailable" hidden>${t.noEndpoint}</p>
              <button type="submit" class="request-primary">${t.send}</button>
            </fieldset>
            <p class="request-error" role="alert"></p>
            <button type="button" class="request-copy" hidden>${t.copy}</button>
            <p class="request-status" role="status"></p>
            <textarea class="request-draft" aria-label="${t.draft}" rows="5" readonly hidden></textarea>
          </form>` : `<p>${t.noScript}</p>`}
        </div>
        <section id="request-receipt" aria-labelledby="receipt-title" hidden>
          <h1 id="receipt-title" tabindex="-1">${t.received}</h1>
          <p>${t.confirmation}</p>
          <a class="request-primary" href="index.html?lang=${lang}#transmission">${t.finish}</a>
        </section>
      </section>
      <div class="partnership-earth" aria-hidden="true">${window.IRI_TERMINAL_EARTH}</div>
    </div></main>`;
  }

  function context(lang, query) {
    const {projects, roadmap, partnership} = window.IRI_CONTENT[lang];
    const item = projects.items.find(p => p.id === query.get('project'));
    const places = locations(lang);
    const region = places.find(p => p.id === query.get('region'));
    const origin = query.get('from');
    const from = places.find(p => p.id === origin?.replace(/^region-/, ''));
    const projectHash = item ? '#project-' + item.id : '';
    let back = 'index.html?lang=' + lang;
    if (from) back = 'regions/' + from.id + '.html?lang=' + lang + projectHash;
    else if (origin === 'partnership' || origin === 'programme') {
      if (region) back += '&region=' + region.id;
      if (item) back += '&project=' + item.id;
      back += '#' + origin;
    }
    else if (item) back += projectHash;
    else if (roadmap.pilot.some(p => p.id === region?.id)) back += '#pilot';
    else if (roadmap.markets.some(p => p.id === region?.id)) back += '#market-' + region.id;
    else if (region) back += '#practice-' + region.id;
    else back += '#top';
    const suggested = item?.routes.length === 1 && places.find(p => p.id === item.routes[0].market);
    const requested = partnership.formats.find(option => option.id === query.get('format'));
    const screening = item || [...roadmap.pilot, ...roadmap.markets].some(place => place.id === region?.id);
    const format = requested?.id || (screening ? 'distribution' : '');
    return {format, project:item?.projectId || item?.id || '', country:region?.name || suggested?.name || '', back};
  }

  // The endpoint is a build-time setting. Never take a destination from the query string.
  function endpointFor(address, href) {
    if (!address) return null;
    try {
      const current = new URL(href);
      const target = new URL(address, current);
      if (target.username || target.password) return null;
      if (target.origin === current.origin && /(^|\.)github\.io$/i.test(current.hostname)) return null;
      if (target.protocol === 'https:' || (target.protocol === 'http:' && current.origin === target.origin)) return target.href;
    } catch { /* Invalid configuration falls back to copying the form. */ }
    return null;
  }

  function requestId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
  }

  async function send(endpoint, payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      // Apps Script handles a simple POST and redirects to the JSON receipt.
      const response = await fetch(endpoint, {
        method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify(payload), redirect:'follow', credentials:'omit', signal:controller.signal
      });
      if (!response.ok) return false;
      const result = await response.json();
      return result?.ok === true && result.id === payload.id;
    } catch {
      return false;
    } finally { clearTimeout(timeout); }
  }

  window.IRI_PARTNERSHIP = {page, labels, context, endpointFor, send};
  if (typeof document === 'undefined') return;
  const root = document.getElementById('app');
  const query = new URL(location.href).searchParams;
  const endpoint = endpointFor(document.body.dataset.endpoint, location.href);
  let stopEarth, accepted = false, previous;

  function mount(lang, draft) {
    stopEarth?.();
    const t = labels[lang];
    const initial = context(lang, query);
    document.documentElement.lang = lang;
    document.title = (accepted ? t.received : t.title) + (lang === 'en' ? ' · IRI' : ' · ИРИ');
    root.innerHTML = page(lang, null, true);
    const find = selector => root.querySelector(selector);
    const back = find('.region-back');
    back.href = initial.back;
    if (document.referrer && history.length > 1 && !['partnership', 'programme'].includes(query.get('from'))) {
      const source = new URL(document.referrer);
      const base = new URL('.', location.href);
      if ((source.searchParams.get('lang') || 'ru') === lang &&
          source.origin === base.origin && source.pathname.startsWith(base.pathname) &&
          /^(index\.html|regions\/[\w-]+\.html)?$/.test(source.pathname.slice(base.pathname.length))) {
        back.addEventListener('click', event => {
          if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          history.back();
        });
      }
    }

    if ('IntersectionObserver' in window) stopEarth = window.IRI_TERMINAL_EARTH_MOUNT(find('.terminal-earth'));
    const form = find('#request-form');
    const note = find('.request-message');
    const {format, country, project, email, message, consent} = form.elements;
    const languages = find('.request-languages');
    languages.addEventListener('click', event => {
      const next = event.target.dataset.language;
      if (!next || next === lang) return;
      const local = locations(lang).find(p => p.name === country.value);
      const nextCountry = locations(next).find(p => p.id === local?.id)?.name || country.value;
      const url = new URL(location.href);
      url.searchParams.set('lang', next);
      try { history.replaceState(history.state, '', url); } catch { /* Local file preview. */ }
      mount(next, {format:format.value, country:nextCountry, project:project.value, email:email.value, message:message.value, note:note.open, consent:consent.checked});
      find('[aria-pressed="true"]').focus({preventScroll:true});
    });
    if (accepted) {
      find('.terminal-prompt').hidden = true;
      find('#request-receipt').hidden = false;
      return;
    }

    format.value = (draft || initial).format;
    country.value = (draft || initial).country;
    project.value = (draft || initial).project;
    email.value = draft?.email || '';
    message.value = draft?.message || '';
    consent.checked = draft?.consent || false;
    note.open = draft?.note || false;
    function showSelection() {
      message.placeholder = t.hints[format.value];
      project.options[0].textContent = format.value === 'distribution' ? t.suggest : t.undecided;
      for (const select of [format, project]) {
        select.nextElementSibling.textContent = select.selectedOptions[0].textContent;
      }
    }
    showSelection();
    format.addEventListener('change', showSelection);
    project.addEventListener('change', showSelection);

    const submit = find('[type="submit"]');
    const error = find('.request-error');
    const copy = find('.request-copy');
    const status = find('.request-status');
    const manual = find('.request-draft');
    if (!endpoint) {
      find('.request-consent').hidden = true;
      consent.disabled = true;
      find('.request-unavailable').hidden = false;
      submit.textContent = t.copy;
    }
    function values() {
      const line = formatLine(lang, format.selectedOptions[0].textContent);
      return {
        country:country.value.trim(), project:project.value ? project.selectedOptions[0].textContent : '',
        email:email.value.trim(), message:[line, message.value.trim()].filter(Boolean).join('\n')
      };
    }
    async function copyDraft() {
      const data = values();
      const text = [data.country, data.project || project.options[0].textContent, data.email, data.message].join('\n');
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = t.copied;
      } catch {
        status.textContent = t.manual;
        manual.value = text;
        manual.hidden = false;
        manual.focus();
        manual.select();
      }
    }
    copy.addEventListener('click', copyDraft);
    form.addEventListener('input', () => {
      status.textContent = error.textContent = '';
      manual.hidden = copy.hidden = true;
    });
    const fields = find('fieldset');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (fields.disabled || !form.reportValidity()) return;
      if (!endpoint) { await copyDraft(); return; }
      const payload = {...values(), lang, consent:consent.checked};
      // A retry after a lost response must not add another row.
      const key = JSON.stringify(payload);
      if (previous?.key !== key) previous = {key, id:requestId()};
      error.textContent = status.textContent = '';
      copy.hidden = manual.hidden = true;
      fields.disabled = true;
      languages.querySelectorAll('button').forEach(button => { button.disabled = true; });
      form.setAttribute('aria-busy', 'true');
      submit.textContent = t.sending;
      if (await send(endpoint, {...payload, id:previous.id})) {
        accepted = true;
        previous = null;
        mount(lang);
        find('#receipt-title').focus();
        return;
      }
      fields.disabled = false;
      languages.querySelectorAll('button').forEach(button => { button.disabled = false; });
      form.removeAttribute('aria-busy');
      submit.textContent = t.send;
      error.textContent = t.failed;
      copy.hidden = false;
      submit.focus();
    });
    // Enable controls only after intercepting native submission.
    fields.disabled = false;
  }

  mount(query.get('lang') === 'en' ? 'en' : 'ru');
})();
