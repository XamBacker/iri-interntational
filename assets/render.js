(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const logo = () => `<svg viewBox="0 0 228 80" class="iri-logo" aria-hidden="true"><path fill="currentColor" d="M0 0h23v43L48 0h23v80H48V37L23 80H0zM82 0h38q34 0 34 29t-34 29h-15v22H82zm23 20v18h14q12 0 12-9t-12-9zM157 0h23v43l25-43h23v80h-23V37l-25 43h-23z"/></svg>`;
  const arrow = direction => `<span aria-hidden="true">${direction}</span>`;
  const atlasGroups = ['pilot', 'markets', 'practices'];
  const projectLabels = {
    ru: {
      routes: 'Возможности дистрибуции', related: 'Связанные проекты', full: 'Открыть постер в полном размере',
      previous: 'Предыдущий проект', next: 'Следующий проект', close: 'Закрыть связанные проекты', open: 'Карточка проекта',
      back: 'К постерам', proposal: 'Предложение из исследования', evidence: 'Данные для исследования', hypothesis: 'Гипотеза для проверки'
    },
    en: {
      routes: 'Distribution opportunities', related: 'Related projects', full: 'Open full-size poster',
      previous: 'Previous project', next: 'Next project', close: 'Close related projects', open: 'Project details',
      back: 'Back to posters', proposal: 'Research proposal', evidence: 'Research evidence', hypothesis: 'Working hypothesis'
    }
  };

  function projectRoutes(roadmap, routes, lang) {
    const labels = projectLabels[lang];
    return `<ul class="project-routes" role="list">${routes.map(route => {
      const market = roadmap.markets.find(item => item.id === route.market);
      const place = market || roadmap.pilot.find(item => item.id === route.market);
      const href = market ? '#market-' + market.id : '#pilot';
      return `<li>
        <div class="route-heading"><a href="${esc(href)}" data-project-market="${esc(place.id)}">${esc(place.name)} ${arrow('↗')}</a>
          <span class="route-basis">${esc(labels[route.basis])}</span></div>
        <h4 class="route-kind">${esc(route.kind)}</h4><p>${esc(route.reason)}</p>
      </li>`;
    }).join('')}</ul>`;
  }

  function projectList(items) {
    return items.filter(item => !item.projectId || item.projectId === item.id);
  }

  function linkedProjects(items, placeId) {
    return projectList(items).filter(item => item.routes.some(route => route.market === placeId));
  }

  function relatedProjects(items, placeId, lang) {
    const linked = linkedProjects(items, placeId);
    if (!linked.length) return '';
    return `<details class="atlas-projects" data-projects-market="${esc(placeId)}"><summary>${projectLabels[lang].related} (${linked.length})</summary>
      <ul role="list">${linked.map(p => `<li><a href="#project-${esc(p.id)}" data-project="${esc(p.id)}" aria-haspopup="dialog">${esc(p.title)} ${arrow('↗')}</a></li>`).join('')}</ul>
    </details>`;
  }

  function atlasDetail(roadmap, group, place) {
    const market = group === 'markets';
    const context = market ? [place.name, ...place.regions.map(id => roadmap.regions[id])].join(' · ') : place.city || place.market;
    return `<p class="atlas-context mono">${esc(context)}</p>
      <h3 data-frame-type>${esc(market ? roadmap.globe.marketDetail : place.title || place.name)}</h3>
      <p class="atlas-description" data-frame-type>${esc(place.text)}</p>`;
  }

  function relatedFrame(project, placeId, lang) {
    const labels = projectLabels[lang];
    const route = project.routes.find(item => item.market === placeId);
    return `<div class="related-title">
        <img src="${esc(project.thumb)}" alt="" width="${project.width}" height="${project.height}">
        <h3 data-frame-type>${esc(project.title)}</h3>
      </div>
      <p class="route-basis">${esc(labels[route.basis])}</p>
      <h4 data-frame-type>${esc(route.kind)}</h4><p data-frame-type>${esc(route.reason)}</p>
      <a id="related-project-link" href="#project-${esc(project.id)}" data-project="${esc(project.id)}" aria-haspopup="dialog">${labels.open} ${arrow('↗')}</a>`;
  }

  function interactiveDetail(roadmap, group, place, linked, lang) {
    const labels = projectLabels[lang];
    const front = `<div class="atlas-region atlas-track-card atlas-front">${atlasDetail(roadmap, group, place)}</div>`;
    if (!linked.length) return front;
    return `${front}<div class="atlas-projects-tracker atlas-track-card">
      <div class="related-overview">
        <button type="button" class="related-open" data-related-open aria-expanded="false" aria-controls="related-drawer">
          ${labels.related} (${linked.length}) ${arrow('→')}</button>
        <div class="related-preview" aria-hidden="true">${linked.slice(0, 3).map(project =>
          `<img src="${esc(project.thumb)}" alt="" width="${project.width}" height="${project.height}">`).join('')}</div>
      </div>
      <div id="related-drawer" class="related-drawer" data-projects-market="${esc(place.id)}" inert>
        <div class="related-clip"><div class="related-sheet">
          <div class="related-tools">
            <span class="atlas-context mono">${esc(place.name)}</span>
            <button type="button" data-related-close aria-label="${labels.close}" title="${labels.close}">×</button>
          </div>
          <div class="related-project-frame"></div>
          <div class="related-pager">
            ${linked.length > 1 ? `<button type="button" data-related-step="-1" aria-label="${labels.previous}" title="${labels.previous}">←</button>` : ''}
            <span data-related-count class="mono"></span>
            ${linked.length > 1 ? `<button type="button" data-related-step="1" aria-label="${labels.next}" title="${labels.next}">→</button>` : ''}
          </div>
        </div></div>
      </div>
    </div>`;
  }

  function atlas(roadmap, items, lang) {
    const ui = roadmap.globe;
    return `<div class="atlas" id="atlas-view">
      <div class="atlas-stage" hidden>
        <div class="atlas-modes" role="group" aria-label="${esc(ui.label)}">
          ${atlasGroups.map(group => `<button type="button" data-atlas-group="${group}" aria-pressed="${group === 'pilot'}" aria-controls="atlas-detail">
            <i class="atlas-hatch hatch-${group}" aria-hidden="true"></i>${esc(ui[group])}</button>`).join('')}
        </div>
        <canvas id="market-globe" role="img" aria-label="${esc(ui.label)}"></canvas>
        <svg class="atlas-tracking" aria-hidden="true" focusable="false">
          <g class="track-region" visibility="hidden"><polyline/><path/><circle r="2"/></g>
          <g class="track-projects" visibility="hidden"><polyline/><path/><circle r="2"/></g>
        </svg>
        <div class="atlas-navigate">
          <button type="button" data-atlas-step="-1" aria-label="${esc(ui.previous)}" title="${esc(ui.previous)}" disabled>←</button>
          <button type="button" data-atlas-reset aria-label="${esc(ui.reset)}" title="${esc(ui.reset)}">◎</button>
          <button type="button" data-atlas-step="1" aria-label="${esc(ui.next)}" title="${esc(ui.next)}" disabled>→</button>
          <button type="button" data-atlas-tour aria-pressed="true" aria-label="${lang === 'ru' ? 'Автоматическое вращение' : 'Automatic rotation'}"><span aria-hidden="true">Ⅱ</span></button>
        </div>
      </div>
      <div class="atlas-panel">
        <article id="atlas-detail" class="atlas-detail">
          ${atlasDetail(roadmap, 'pilot', roadmap.pilot[0])}
          ${relatedProjects(items, roadmap.pilot[0].id, lang)}
        </article>
        <p id="atlas-announcement" class="sr-only" role="status" aria-atomic="true"></p>
      </div>
    </div>`;
  }

  function cardTitle(place) {
    return `<h3><span class="card-static">${esc(place.name)}</span><button type="button" data-atlas-card="${esc(place.id)}" aria-controls="atlas-view" hidden>${esc(place.name)} ${arrow('↗')}</button></h3>`;
  }

  function marketSection(roadmap, ru, items) {
    const filters = [['all', roadmap.allLabel], ...Object.entries(roadmap.regions)];
    return `<section id="roadmap" class="section wrap" data-interface-reveal aria-label="${esc(roadmap.globe.label)}">
      <div class="atlas-layout" id="pilot" tabindex="-1">
        ${atlas(roadmap, items, ru ? 'ru' : 'en')}
        <p id="atlas-intro" class="atlas-note" data-type-reveal>${esc(roadmap.intro)}</p>
      </div>
        <details class="market-directory" id="markets" open>
        <summary>${esc(roadmap.globe.marketsTitle)}</summary>
        <div class="market-filters" role="group" aria-label="${esc(roadmap.filterLabel)}" hidden>
          ${filters.map(([id, label]) => `<button type="button" class="mono" data-market-filter="${esc(id)}" aria-controls="market-list" aria-pressed="${id === 'all'}">${esc(label)}</button>`).join('')}
        </div>
        <ul id="market-list" class="market-grid" role="list">
          ${roadmap.markets.map(market => `<li id="market-${esc(market.id)}" class="market-card" data-market-regions="${esc(market.regions.join(' '))}">
            <p class="market-region mono">${esc(market.regions.map(id => roadmap.regions[id]).join(' · '))}</p>
            ${cardTitle(market)}
            <p>${esc(market.text)}</p>
            ${relatedProjects(items, market.id, ru ? 'ru' : 'en')}
          </li>`).join('')}
        </ul>
        </details>
        <details class="market-practices">
          <summary>${esc(roadmap.practicesTitle)}</summary>
          <ul class="market-grid" role="list">
            ${roadmap.practices.map(practice => `<li id="practice-${esc(practice.id)}" class="market-card">
              <p class="market-region mono">${esc(practice.market)}</p>
              ${cardTitle(practice)}
              <p>${esc(practice.text)}</p>
            </li>`).join('')}
          </ul>
        </details>
        <p class="market-transition">${esc(roadmap.transition)}</p>
      </section>`;
  }

  function cookieChoices(lang) {
    const ru = lang === 'ru';
    const options = [
      ['all', ru ? 'Все' : 'All', 'M11 5v14L1 12z M23 5v14l-10-7z'],
      ['necessary', ru ? 'Необходимые' : 'Necessary', 'M6 4v16l14-8z'],
      ['none', ru ? 'Никакие' : 'None', 'M5 4h5v16H5z M14 4h5v16h-5z']
    ];
    return `<h2 id="cookie-title" tabindex="-1" autofocus>${ru ? 'Настройки cookies' : 'Cookie preferences'}</h2>
      <p id="cookie-description">${ru ? 'Для запуска выберите «Все» или «Необходимые». «Никакие» ставит загрузку на паузу.' : 'Choose All or Necessary to start. None pauses loading.'}</p>
      <p data-cookie-paused role="status" hidden>${ru ? 'Загрузка на паузе.' : 'Loading paused.'}</p>
      <p data-cookie-error role="alert" hidden>${ru ? 'Не удалось загрузить сайт. Нажмите «Все» или «Необходимые», чтобы повторить.' : 'The site could not load. Select All or Necessary to retry.'}</p>
      <div class="cookie-choices">
        ${options.map(([value, label, icon]) => `<button type="button" data-cookie-choice="${value}">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${icon}"/></svg>
          <span>${label}</span>
        </button>`).join('')}
      </div>`;
  }

  function page(lang = 'ru') {
    const c = window.IRI_CONTENT[lang];
    const {email, site} = window.IRI_CONTACT;
    const {contact, hero, roadmap, nextStage, footer} = c;
    const ru = lang === 'ru';
    const ui = ru ? {
      skip: 'Пропустить заставку', close: 'Закрыть', prev: 'Назад', next: 'Далее',
      home: 'ИРИ — главная', brand: 'Институт развития интернета', languages: 'Язык',
      effects: 'Аналоговые эффекты', posters: 'Проекты при поддержке ИРИ'
    } : {
      skip: 'Skip intro', close: 'Close', prev: 'Previous', next: 'Next',
      home: 'IRI — home', brand: 'Institute for Internet Development', languages: 'Language',
      effects: 'Analogue effects', posters: 'Projects supported by IRI'
    };
    const cta = esc(contact.cta);
    const mailto = `mailto:${email}?subject=${encodeURIComponent(contact.subject)}&body=${encodeURIComponent(contact.body)}`;
    const cities = c.cities.map((city, index) => `<a href="#${city.place ? `market-${esc(city.place)}` : esc(city.target)}" title="${esc(city.status)}">
      ${arrow(index < 2 ? '✳' : '+')} ${esc(city.name)}<span class="sr-only"> · ${esc(city.status)}</span>
    </a>`).join('');
    const posters = c.projects.items.map((item, index) => `
      <a class="scene-poster" id="scene-${item.id}" href="#project-${item.id}" data-project="${item.id}" aria-haspopup="dialog"
        aria-label="${esc(item.title)}" title="${esc(item.title)}"><img src="${item.thumb}" data-full="${esc(item.image)}" alt=""
        width="${item.width}" height="${item.height}" decoding="async" loading="${index < 9 ? 'eager' : 'lazy'}"></a>`).join('');

    return `<a href="#roadmap" class="skip">${ui.skip}</a>
    <header class="site-header">
      <div class="cities wrap mono">${cities}</div>
      <div class="nav-row wrap">
        <a class="small-brand" href="#top" aria-label="${ui.home}">${logo()}</a>
        <a class="header-cta" href="#contact">${cta}</a>
        <div class="controls mono">
          <div class="languages" role="group" aria-label="${ui.languages}">
            <button data-lang="ru" lang="ru" aria-label="Русский" aria-pressed="${ru}">RU</button>
            <button data-lang="en" lang="en" aria-label="English" aria-pressed="${!ru}">EN</button>
          </div>
          <button type="button" data-action="effects" class="fx-switch" aria-pressed="true" aria-label="${ui.effects}" title="${ui.effects}">
            <svg width="32" height="22" viewBox="0 0 32 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <rect x="1" y="1.5" width="30" height="19" rx="1.5"/>
              <rect x="4" y="4.5" width="24" height="10" rx="1"/>
              <circle cx="8.5" cy="9.5" r="2.5"/><circle cx="23.5" cy="9.5" r="2.5"/>
              <path d="M12.5 6v7m7-7v7M4 20.5l2-3h20l2 3"/>
            </svg>
          </button>
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1">
      <section id="top" class="intro" aria-label="${esc(hero.eyebrow)}">
        <div class="intro-stage">
          <div class="intro-grid" aria-hidden="true"></div>
          <canvas class="intro-globe" aria-hidden="true"></canvas>
          <div id="projects" class="intro-posters" role="group" tabindex="-1" aria-label="${ui.posters}">${posters}</div>
          <div class="intro-logo" aria-hidden="true">${logo()}</div>
          <canvas class="intro-pixels" aria-hidden="true"></canvas>
          <div class="intro-copy">
            <span class="intro-extra eyebrow mono">${esc(hero.eyebrow)}</span>
            <h1 id="intro-title" data-intro-type>${esc(hero.title)}</h1>
            <p data-intro-type>${esc(hero.lead)}</p>
            <a class="button primary" href="#contact">${cta} ${arrow('↘')}</a>
          </div>
        </div>
      </section>
      ${marketSection(roadmap, ru, c.projects.items)}
      <section id="model" class="next-stage wrap" data-interface-reveal aria-labelledby="next-stage-title">
        <h2 id="next-stage-title" data-type-reveal>${esc(nextStage.title)}</h2>
        <p data-type-reveal>${esc(nextStage.text)}</p>
      </section>
      <section id="partnership" class="section partnership" data-interface-reveal aria-labelledby="contact-title">
        <div class="wrap">
          <div id="contact" class="contact" tabindex="-1">
            <div class="contact-copy">
              <h2 id="contact-title" data-type-reveal>${esc(contact.title)}</h2>
              <p data-type-reveal>${esc(contact.intro)}</p>
            </div>
            <div class="contact-actions">
              <a class="button primary" href="${esc(mailto)}">${cta} ${arrow('↗')}</a>
              <div class="contact-address">
                <span class="sr-only">${esc(contact.label)}</span>
                <span id="contact-email" class="mono">${email}</span>
                <button class="copy-email" data-action="copy-email" hidden>${esc(contact.copy)}</button>
              </div>
              <p id="copy-status" class="contact-status" role="status"></p>
            </div>
          </div>
        </div>
      </section>
    </main>
    <footer class="wrap footer">
      <span>${esc(footer.credit)}</span>
      <a href="${esc(site)}">${esc(footer.site)} ${arrow('↗')}</a>
      <button type="button" class="cookie-settings" data-action="cookie-settings" aria-haspopup="dialog" hidden>${ru ? 'Настройки cookies' : 'Cookie preferences'}</button>
      <a href="#top">${arrow('↑')} ${esc(footer.top)}</a>
    </footer>
    <dialog id="poster-dialog" aria-labelledby="dialog-title">
      <div class="dialog-header">
        <h2 id="dialog-title"></h2>
        <button data-action="close" class="button" autofocus>${ui.close} ×</button>
      </div>
      <div class="project-layout">
        <a id="full-poster-link" class="project-art" target="_blank" rel="noopener" aria-label="${projectLabels[lang].full}" title="${projectLabels[lang].full}">
          <img id="full-poster" alt="">
        </a>
        <div class="project-distribution">
          <h3>${projectLabels[lang].routes}</h3>
          <div id="project-routes"></div>
        </div>
      </div>
      <div class="dialog-controls">
        <button class="button" data-action="previous">← ${ui.prev}</button>
        <span id="poster-count" class="mono" aria-live="polite"></span>
        <button class="button" data-action="next">${ui.next} →</button>
      </div>
    </dialog>
    <noscript>${c.projects.items.map(p => `<article id="project-${esc(p.id)}" class="project-fallback wrap">
      <h2>${esc(p.title)}</h2>
      <div class="project-layout"><a href="${esc(p.image)}" class="project-art" aria-label="${projectLabels[lang].full}">
        <img src="${esc(p.thumb)}" width="${p.width}" height="${p.height}" alt="${esc(p.title)}" loading="lazy"></a>
        <div class="project-distribution"><h3>${projectLabels[lang].routes}</h3>${projectRoutes(roadmap, p.routes, lang)}</div>
      </div>
      <a href="#projects">${projectLabels[lang].back} ${arrow('↑')}</a>
    </article>`).join('')}</noscript>`;
  }

  window.IRI_RENDER = {page, cookieChoices, esc, atlasGroups, atlasDetail, projectList, projectRoutes, linkedProjects, relatedProjects, relatedFrame, interactiveDetail};
})();
