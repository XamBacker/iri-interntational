(() => {
  const {esc, pageNav} = window.IRI_RENDER;
  const copy = {
    ru: {
      title: 'Политика обработки персональных данных',
      draft: 'Черновик для прототипа',
      intro: 'В этой версии описано, как прототип сайта ИРИ запоминает выбор в окне «Настройки Cookies».',
      sections: [
        ['Оператор', 'Оператор сайта — [полное наименование и адрес оператора]. Контакт для обращений — [электронная почта оператора].'],
        ['Что сохраняется', 'В локальном хранилище браузера (localStorage) сохраняется ключ iri-cookie-choice со значением «Все», «Необходимые» или «Никакие».'],
        ['Для чего сохраняется выбор', 'Сайт читает настройку при повторном посещении, чтобы восстановить выбор. «Все» и «Необходимые» открывают сайт. «Никакие» приостанавливает его загрузку.'],
        ['Срок хранения', 'Настройка остаётся в браузере до изменения выбора или удаления данных сайта. У ключа нет установленного срока действия.'],
        ['Как изменить выбор', 'Откройте «Настройки Cookies» в разделе «Структура». Чтобы сбросить настройку, удалите данные этого сайта в браузере.'],
        ['Обращения', 'Вопросы о хранении настройки и запросы, связанные с обработкой персональных данных, можно направить на [электронную почту оператора].']
      ]
    },
    en: {
      title: 'Personal data policy',
      draft: 'Prototype draft',
      intro: 'This version explains how the IRI site prototype remembers a visitor’s cookie preference.',
      sections: [
        ['Data controller', 'The site controller is [full legal name and postal address]. For requests, write to [controller email address].'],
        ['What is saved', 'The browser’s local storage (localStorage) keeps the iri-cookie-choice key with the value “All”, “Necessary” or “None”.'],
        ['Why the preference is saved', 'The site reads the saved preference on return visits. “All” and “Necessary” open the site. “None” pauses site loading.'],
        ['Retention', 'The preference stays in the browser until you change it or clear the site’s data. The entry has no preset expiry.'],
        ['Changing your preference', 'Open “Cookie preferences” under “Structure”. To reset the preference, clear this site’s data in your browser.'],
        ['Questions and requests', 'Send questions about the saved preference or personal data requests to [controller email address].']
      ]
    }
  };

  function page(lang) {
    const text = copy[lang];
    const {roadmap, projects} = window.IRI_CONTENT[lang];
    return `<main class="institute-shell">
      <article class="institute-screen" aria-labelledby="privacy-title">
        ${pageNav(`index.html?lang=${lang}#site-map`, lang)}
        <header class="institute-hero privacy-hero">
          <div class="institute-title">
            <p class="privacy-draft">${esc(text.draft)}</p>
            <h1 id="privacy-title" class="eyebrow">${esc(text.title)}</h1>
            <p class="privacy-intro">${esc(text.intro)}</p>
          </div>
        </header>
        <div class="institute-content">
          ${text.sections.map(([title, paragraph]) => `<section class="institute-section">
            <h2 class="eyebrow">${esc(title)}</h2>
            <p>${esc(paragraph)}</p>
          </section>`).join('\n          ')}
        </div>
      </article>
      ${window.IRI_SITE_MAP.render({lang, roadmap, projects: projects.items, policyPage: true})}
    </main>`;
  }

  window.IRI_PRIVACY = {copy, page};
})();
