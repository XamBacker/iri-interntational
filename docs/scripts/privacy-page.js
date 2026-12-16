(() => {
  const {esc, pageNav} = window.IRI_RENDER;
  const copy = {
    ru: {
      title: 'Политика обработки персональных данных',
      draft: 'Учебный проект',
      intro: 'Здесь можно проверить, как работает заявка на партнёрство. Используйте тестовый адрес, например demo@example.org. Не указывайте личные или конфиденциальные сведения.',
      sections: [
        ['Назначение формы', 'Заявку видит автор учебного проекта. Она нужна для демонстрации работы сервиса. В Институт развития интернета заявка не поступает.'],
        ['Состав заявки', 'В таблицу попадают адрес для ответа, страна или регион, формат партнёрства, выбранный проект, комментарий, язык формы, отметка о согласии, время и номер заявки.'],
        ['Хранение', 'При отправке через Google Apps Script данные записываются в закрытую Google Таблицу автора. В локальной демонстрации используется временная таблица на компьютере, где запущен сервер. Посетители сайта не могут просматривать заявки.'],
        ['Выбор посетителя', 'Можно закрыть форму до отправки и продолжить просмотр сайта. Сайт не сохраняет черновики в хранилище браузера. Кнопка копирования переносит текст в буфер обмена без отправки.']
      ]
    },
    en: {
      title: 'Personal data policy',
      draft: 'Student project',
      intro: 'Use a test address such as demo@example.org to try a partnership request. Please leave out personal or confidential details.',
      sections: [
        ['Purpose', 'The student who created the prototype can review requests to demonstrate the service. They are not forwarded to the Institute for Internet Development.'],
        ['Request details', 'The table contains the reply email, country or region, partnership format, selected title, comment, language, consent, submission time and request ID.'],
        ['Storage', 'When connected to Google Apps Script, the form writes to a private Google spreadsheet owned by the student. The local demo uses a temporary table on the computer running the preview server. Site visitors cannot browse submissions.'],
        ['Your choice', 'You can leave without submitting and keep browsing. The site does not save drafts in browser storage. Copying a request puts its text on the clipboard without sending it.']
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
