(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const logo = () => `<svg viewBox="0 0 228 80" class="iri-logo" aria-hidden="true"><path fill="currentColor" d="M0 0h23v43L48 0h23v80H48V37L23 80H0zM82 0h38q34 0 34 29t-34 29h-15v22H82zm23 20v18h14q12 0 12-9t-12-9zM157 0h23v43l25-43h23v80h-23V37l-25 43h-23z"/></svg>`;
  const arrow = direction => `<span aria-hidden="true">${direction}</span>`;
  const atlasGroups = ['pilot', 'markets', 'practices'];
  const projectLabels = {
    ru: {
      routes: 'Где и как показать проект', related: 'Связанные проекты', full: 'Открыть постер в полном размере',
      back: 'К постерам', proposal: 'Предложение по показу', evidence: 'Опыт на рынке', hypothesis: 'Идея для обсуждения'
    },
    en: {
      routes: 'Where and how to screen this title', related: 'Related projects', full: 'Open full-size poster',
      back: 'Back to posters', proposal: 'Screening proposal', evidence: 'Local experience', hypothesis: 'Idea for discussion'
    }
  };

  function screeningLink(lang, region, project, from) {
    const href = (from ? '../' : '') + 'partnership.html?lang=' + lang +
      '&region=' + encodeURIComponent(region) + (project ? '&project=' + encodeURIComponent(project) : '') +
      (from ? '&from=' + encodeURIComponent(from) : '');
    return `<a class="screening-link" href="${esc(href)}">${lang === 'ru' ? 'Обсудить показ' : 'Discuss a screening'} ${arrow('↗')}</a>`;
  }

  function projectRoutes(roadmap, project, lang, currentRegion = null, preferred = currentRegion) {
    const routes = preferred ? [...project.routes].sort((a,b) =>
      Number(b.market === preferred) - Number(a.market === preferred)) : project.routes;
    const labels = projectLabels[lang];
    return `<ul class="project-routes" role="list">${routes.map(route => {
      const market = roadmap.markets.find(item => item.id === route.market);
      const place = market || roadmap.pilot.find(item => item.id === route.market);
      const href = currentRegion ? `${place.id}.html?lang=${lang}` : market ? '#market-' + market.id : '#pilot';
      const name = `<span data-frame-type>${esc(place.name)}</span>`;
      const destination = currentRegion === place.id ? name
        : `<a href="${esc(href)}"${currentRegion ? '' : ` data-project-market="${esc(place.id)}"`}>${name} ${arrow('↗')}</a>`;
      return `<li>
        <div class="route-heading">${destination}
          <span class="route-basis" data-frame-type>${esc(labels[route.basis])}</span></div>
        <h4 class="route-kind eyebrow" data-frame-type>${esc(route.kind)}</h4><p data-frame-type>${esc(route.reason)}</p>
        ${screeningLink(lang, place.id, project.projectId || project.id, currentRegion)}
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

  function regionName(group, place) {
    return group === 'practices' ? place.market : place.name;
  }

  function regionContext(roadmap, group, place) {
    if (group === 'practices') return place.name;
    if (group === 'pilot') return roadmap.globe.pilot;
    return [...place.regions.map(id => roadmap.regions[id]), roadmap.globe.marketDetail].join(' · ');
  }

  function regionHref(place, lang) {
    return `regions/${encodeURIComponent(place.id)}.html?lang=${lang}`;
  }

  function atlasDetail(roadmap, group, place, lang, selected = null) {
    const ru = lang === 'ru';
    const region = regionHref(place, lang);
    const projects = group === 'pilot' ? (ru ? 'О пилоте' : 'Pilot details') : (ru ? 'Все проекты' : 'All projects');
    return `<p class="atlas-context mono">${esc(regionContext(roadmap, group, place))}</p>
      <h3 class="eyebrow"><a class="atlas-region-link" href="${region}" data-frame-type>${esc(regionName(group, place))}</a></h3>
      <p class="atlas-description" data-frame-type>${esc(place.text)}</p>${selected ? `
      <p class="atlas-selection">${ru ? 'Ваш выбор' : 'Selected title'} · <a href="#project-${esc(selected.id)}" data-project="${esc(selected.id)}" data-projects-market="${esc(place.id)}" aria-haspopup="dialog">${esc(selected.title)}</a></p>` : ''}
      <div class="region-actions">
        ${group === 'practices' ? `<a class="region-projects-link" href="${region}">${ru ? 'Изучить практику' : 'Explore this approach'} ${arrow('↗')}</a>`
          : `${screeningLink(lang, place.id, selected?.id)}
          <a class="region-projects-link" href="${region}">${projects} ${arrow('↗')}</a>`}
      </div>`;
  }

  function relatedFrame(project, placeId, lang, standalone = false) {
    const labels = projectLabels[lang];
    const route = project.routes.find(item => item.market === placeId);
    const id = esc(project.id);
    const projectUrl = '#project-' + id;
    const trigger = standalone ? 'data-region-project-open' : 'data-project';
    return `<article class="atlas-project-frame atlas-track-card" data-projects-market="${esc(placeId)}" aria-labelledby="atlas-project-title-${id}">
      <div class="related-title">
        <img src="${standalone ? '../' : ''}${esc(project.thumb)}" alt="" width="${project.width}" height="${project.height}">
        <h3 id="atlas-project-title-${id}" class="eyebrow"><a id="atlas-project-link-${id}" class="atlas-project-link"
          href="${projectUrl}" ${trigger}="${id}" aria-haspopup="dialog" data-frame-type>${esc(project.title)}</a></h3>
      </div>
      <p class="route-basis" data-frame-type>${esc(labels[route.basis])}</p>
      <h4 class="route-kind eyebrow" data-frame-type>${esc(route.kind)}</h4>
      <p class="atlas-project-description" data-frame-type>${esc(route.reason)}</p>
      ${screeningLink(lang, placeId, project.id, standalone && placeId)}
    </article>`;
  }

  function interactiveDetail(roadmap, group, place, linked, lang, selected) {
    const front = `<div class="atlas-region atlas-track-card atlas-front">${atlasDetail(roadmap, group, place, lang, selected)}</div>`;
    if (!linked.length) return front;
    return `${front}<div class="atlas-projects-tracker">${linked.map(project => relatedFrame(project, place.id, lang)).join('')}</div>`;
  }

  function pageNav(backHref, lang) {
    const ru = lang === 'ru';
    return `<nav class="region-nav" aria-label="${ru ? 'Навигация' : 'Navigation'}">
        <a class="region-back" href="${esc(backHref)}">${arrow('←')} ${ru ? 'Назад' : 'Back'}</a>
        <div class="region-languages" role="group" aria-label="${ru ? 'Язык' : 'Language'}">
          ${['ru', 'en'].map(code => `<a href="?lang=${code}" lang="${code}" hreflang="${code}" aria-label="${code === 'ru' ? 'Русский' : 'English'}"${code === lang ? ' aria-current="page"' : ''}>${code.toUpperCase()}</a>`).join(' ')}
        </div>
      </nav>`;
  }

  function regionNav(fragment, lang) {
    return pageNav(`../index.html?lang=${lang}#${fragment}`, lang);
  }

  function regionMap(group, place, lang) {
    const label = (lang === 'ru' ? 'Карта · ' : 'Map · ') + regionName(group, place);
    const id = encodeURIComponent(place.id);
    return `<figure class="region-map-figure"><img class="region-map" data-region-map="${id}" src="../assets/region-maps/${id}.svg"
      width="400" height="260" alt="${esc(label)}"></figure>`;
  }

  function regionProjectDetails(roadmap, place, linked, lang) {
    const labels = projectLabels[lang];
    const ru = lang === 'ru';
    const close = ru ? 'Закрыть' : 'Close';
    const back = ru ? 'К проекту' : 'Back to project';
    return `<dialog id="region-project-dialog" class="region-project-dialog" aria-labelledby="region-project-dialog-title">
        <div class="dialog-header">
          <h2 id="region-project-dialog-title" class="eyebrow" data-frame-type></h2>
          <button type="button" class="button" data-region-project-close autofocus>${close} ${arrow('×')}</button>
        </div>
        <div data-region-project-body></div>
      </dialog>
      ${linked.map(project => {
        const id = esc(project.id);
        const poster = '../' + esc(project.image);
        return `<article id="project-${id}" class="project-fallback" data-region-project-detail>
        <h2 class="eyebrow">${esc(project.title)}</h2>
        <div class="project-layout">
          <a href="${poster}" class="project-art" target="_blank" rel="noopener" aria-label="${labels.full}">
            <img src="${poster}" width="${project.width}" height="${project.height}" alt="${esc(project.title)}" loading="lazy">
          </a>
          <div class="project-distribution">
            <h3 class="eyebrow" data-frame-type>${labels.routes}</h3>
            ${projectRoutes(roadmap, project, lang, place.id)}
          </div>
        </div>
        <a href="#atlas-project-link-${id}">${back} ${arrow('↑')}</a>
      </article>`;
      }).join('\n      ')}`;
  }

  function regionPage(roadmap, group, place, items, lang) {
    if (group === 'practices') return window.IRI_INSTITUTE_PAGE.render(roadmap, place, items, lang);
    const linked = linkedProjects(items, place.id);
    const fragment = group === 'pilot' ? 'pilot' : 'market-' + place.id;
    return `<main class="region-profile wrap">
      ${regionNav(fragment, lang)}
      <header class="region-heading">
        <div class="region-copy">
          <p class="atlas-context mono">${esc(regionContext(roadmap, group, place))}</p>
          <h1 class="eyebrow">${esc(regionName(group, place))}</h1>
          <p class="region-description">${esc(place.text)}</p>${place.outlook ? `
          <p class="region-description">${esc(place.outlook)}</p>` : ''}
          <div class="region-actions">
            ${screeningLink(lang, place.id, null, place.id)}
            <a class="region-projects-link" href="../index.html?lang=${lang}&amp;region=${esc(place.id)}#programme">${lang === 'ru' ? 'Международная программа' : 'International programme'} ${arrow('↗')}</a>
          </div>
        </div>
        ${regionMap(group, place, lang)}
      </header>
      ${linked.length ? `<section class="region-projects" aria-labelledby="region-projects-title">
        <h2 id="region-projects-title" class="eyebrow">${projectLabels[lang].related}</h2>
        <div class="region-project-grid">${linked.map(project => relatedFrame(project, place.id, lang, true)).join('')}</div>
      </section>
      ${regionProjectDetails(roadmap, place, linked, lang)}` : ''}
    </main>
    ${window.IRI_SITE_MAP.render({lang, roadmap, projects: items, current: place.id})}`;
  }

  function atlas(roadmap, items, lang) {
    const ui = roadmap.globe;
    return `<div class="atlas" id="atlas-view">
      <div class="atlas-stage" hidden>
        <label class="atlas-selector"><span class="sr-only">${lang === 'ru' ? 'Выбрать страну или институт' : 'Choose a country or institution'}</span>
          <select data-destination>${atlasGroups.map(group => `<optgroup label="${esc(ui[group])}">${roadmap[group].map(place =>
            `<option value="${esc(place.id)}">${esc(place.name)}</option>`).join('')}</optgroup>`).join('')}</select>
        </label>
        <div class="atlas-modes" role="group" aria-label="${esc(ui.label)}">
          ${atlasGroups.map(group => `<button type="button" data-atlas-group="${group}" aria-pressed="${group === 'pilot'}" aria-controls="atlas-detail">
            <i class="atlas-hatch hatch-${group}" aria-hidden="true"></i><span>${esc(ui[group])}</span></button>`).join('')}
        </div>
        <canvas id="market-globe" role="img" aria-label="${esc(ui.label)}"></canvas>
        <svg class="atlas-tracking" aria-hidden="true" focusable="false">
          <g class="track-region" visibility="hidden"><polyline/></g>
          <g class="track-projects" visibility="hidden"><g class="track-project-lines"></g></g>
        </svg>
        <div class="atlas-navigate">
          <button type="button" data-atlas-step="-1" aria-label="${esc(ui.previous)}" title="${esc(ui.previous)}" disabled>←</button>
          <button type="button" data-atlas-reset aria-label="${esc(ui.reset)}" title="${esc(ui.reset)}">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7"/></svg>
          </button>
          <button type="button" data-atlas-step="1" aria-label="${esc(ui.next)}" title="${esc(ui.next)}" disabled>→</button>
          <button type="button" data-atlas-tour aria-pressed="true" aria-label="${lang === 'ru' ? 'Автоматическое вращение' : 'Automatic rotation'}"><span aria-hidden="true">Ⅱ</span></button>
        </div>
        <p class="atlas-note">${lang === 'ru' ? 'Маршруты показаны схематично. Контуры на карте не определяют статус территорий.' : 'Routes are illustrative. Map outlines do not indicate the status of territories.'}</p>
      </div>
      <div class="atlas-panel">
        <article id="atlas-detail" class="atlas-detail">
          ${atlasDetail(roadmap, 'pilot', roadmap.pilot[0], lang)}
          ${relatedProjects(items, roadmap.pilot[0].id, lang)}
        </article>
        <p id="atlas-announcement" class="sr-only" role="status" aria-atomic="true"></p>
      </div>
    </div>`;
  }

  function marketSection(roadmap, lang, items) {
    const ru = lang === 'ru';
    return `<section id="roadmap" class="section wrap" data-interface-reveal aria-label="${esc(roadmap.globe.label)}">
      <div class="atlas-layout" id="pilot" tabindex="-1">
        ${atlas(roadmap, items, lang)}
      </div>
      <div class="atlas-bridge">
        <div>
          <h2 class="eyebrow">${esc(roadmap.globe.practices)}</h2>
          <p>${ru
            ? 'На площадке корейского агентства <a href="#practice-kocca">KOCCA</a> продюсеры подбирают проекты по запросу покупателей. Французский <a href="#practice-cnc">CNC</a> помогает авторам из разных стран вместе написать первую серию. Оба подхода можно применить в программе ИРИ.'
            : 'On the platform run by South Korea’s <a href="#practice-kocca">KOCCA</a>, producers match titles to buyers’ briefs. France’s <a href="#practice-cnc">CNC</a> helps writers from different countries co-write a pilot. IRI could draw on both approaches.'}</p>
        </div>
        <a class="flow-link mono" href="#programme">${ru ? 'К программе' : 'View programme'} ${arrow('↓')}</a>
      </div>
    </section>`;
  }

  function programmeSection({programme, projects, roadmap}) {
    const list = programme.pilotProjects.map(({title, project}) => {
      if (!project) return `<li>${esc(title)}</li>`;
      const item = projects.items.find(p => p.id === project);
      const id = esc(item.id);
      return `<li><a id="programme-${id}" href="#project-${id}" data-project="${id}" aria-haspopup="dialog">${esc(item.title)} ${arrow('↗')}</a></li>`;
    });
    return `<section id="programme" class="flow-section wrap" data-interface-reveal aria-labelledby="programme-title">
      <header class="programme-heading mono">
        <h2 id="programme-title" data-type-reveal>${esc(programme.title)}</h2>
        <span>${programme.year}</span>
      </header>
      <div class="programme-stage">
        <div class="programme-results">
          <h3>${esc(programme.origin)} <span>×</span> ${esc(roadmap.pilot[0].name)}</h3>
          <div class="programme-counts">
            <div>
              <strong>${list.length}</strong>
              <p>${programme.countLabel.map(esc).join('<br>')}</p>
            </div>
            <div>
              <strong>${programme.budgetMillions}<span>+</span> <small>${esc(programme.budgetUnit)}</small></strong>
              <p>${programme.budgetLabel.map(esc).join('<br>')}</p>
            </div>
          </div>
        </div>
        <details class="programme-projects">
          <summary>
            <span>${esc(programme.showProjects)} ${arrow('+')}</span>
            <span>${esc(programme.showResults)} ${arrow('−')}</span>
          </summary>
          <ol aria-label="${esc(programme.showProjects)}">${list.join('')}</ol>
        </details>
      </div>
    </section>`;
  }

  // A fan of signal traces, all returning to the same horizontal baseline.
  function signalTraces() {
    const traces = Array.from({length: 21}, (_, i) => {
      const offset = 2 * i;
      const amplitude = 10 - i;
      return `<path d="M0 60 C58 60 70 ${60-i} ${100+offset} 60 S${168+offset} ${60+5*amplitude} ${196+offset} 60 S${254+offset} ${60-6.6*amplitude} ${290+offset} 60 S${374+offset} 60 480 60"/>`;
    });
    return `<svg class="format-signal" viewBox="0 0 480 120" stroke="currentColor" fill="none" aria-hidden="true" focusable="false">${traces.join('')}</svg>`;
  }

  function partnershipSection({partnership}, lang) {
    const ru = lang === 'ru';
    return `<section id="partnership" class="flow-section wrap" data-interface-reveal aria-labelledby="partnership-title">
      <header class="format-heading">
        <h2 class="flow-title" id="partnership-title" data-type-reveal>${esc(partnership.title)}</h2>
        ${signalTraces()}
        <div class="format-context mono" hidden>
          <span data-format-context></span>
          <button type="button" data-clear-selection>${ru ? 'Сбросить выбор' : 'Clear selection'} ${arrow('×')}</button>
        </div>
      </header>
      <ul class="formats" role="list">${partnership.formats.map(({id, title, action, text}) =>
        `<li><a href="partnership.html?lang=${lang}&amp;format=${id}&amp;from=partnership" data-format="${id}">
          <h3>${esc(action)}<span class="sr-only"> (${esc(title)})</span></h3>
          <p>${esc(text)}</p>
          ${arrow('↗')}
        </a></li>`).join('')}
      </ul>
    </section>`;
  }

  const symbols = {
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
    shuffle: '<path d="M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3.5M14 9c1.5-2 2.5-3 4-3h3m-3-3 3 3-3 3"/>',
    fit: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><path d="M8 9h8v6H8z"/>',
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
    plus: '<path d="M4 12h16M12 4v16"/>',
    minus: '<path d="M4 12h16"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    down: '<path d="M12 3v17m-6-6 6 6 6-6"/>'
  };
  const icon = key => `<svg width="20" height="20" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${symbols[key]}</svg>`;

  function mapBar(ru) {
    const button = (action, symbol, label, content = '') => `<button type="button" data-map="${action}" title="${label}" aria-label="${label}" aria-controls="projects">${icon(symbol)}${content}</button>`;
    const random = ru ? 'Случайный проект' : 'Random project';
    const find = ru ? 'Найти проект' : 'Find a project';
    const next = ru ? 'Об ИРИ' : 'About IRI';
    return `<div class="poster-tools mono" role="group" aria-label="${ru ? 'Управление мозаикой' : 'Poster map controls'}" hidden>
      <button type="button" data-map="search" aria-expanded="false" aria-controls="poster-search" aria-label="${find}" title="${find}">${icon('search')}<span>${ru ? 'Поиск' : 'Search'}</span></button>
      ${button('random', 'shuffle', random, '<span>' + random + '</span>')}
      <span class="poster-guide" id="poster-guide"></span>
      <div class="poster-scale">
        ${button('out', 'minus', ru ? 'Отдалить' : 'Zoom out')}
        ${button('home', 'fit', ru ? 'Показать все постеры' : 'Fit all posters', '<span data-map-scale>100%</span>')}
        ${button('in', 'plus', ru ? 'Приблизить' : 'Zoom in')}
      </div>
      ${button('next', 'down', next, '<span>' + next + '</span>')}
      <div id="poster-search" hidden>
        <div class="poster-search-row">
          ${icon('search')}<input type="search" placeholder="${ru ? 'Название проекта' : 'Project title'}" aria-label="${find}" autocomplete="off" spellcheck="false">
          ${button('close', 'close', ru ? 'Закрыть поиск' : 'Close search')}
        </div>
        <ul class="poster-results"></ul>
        <p data-map-empty hidden>${ru ? 'Нет совпадений' : 'No results'}</p>
      </div>
      <button type="button" class="poster-selected" data-map="open" hidden><span></span>${arrow('↗')}</button>
      <span class="sr-only" aria-live="polite" data-map-status></span>
    </div>`;
  }

  function page(lang = 'ru') {
    const c = window.IRI_CONTENT[lang];
    const {contact, hero, roadmap} = c;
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
    const projectsLabel = ru ? 'Проекты' : 'Projects';
    const countriesLabel = ru ? 'Страны' : 'Countries';
    const partnership = `partnership.html?lang=${lang}`;
    const posters = c.projects.items.map((item, index) => `
      <a class="scene-poster" id="scene-${item.id}" draggable="false" href="#project-${item.id}" data-project="${item.id}" aria-haspopup="dialog"
        aria-label="${esc(item.title)}" title="${esc(item.title)}"><img src="${item.thumb}" data-full="${esc(item.image)}" alt=""
        width="${item.width}" height="${item.height}" decoding="async" loading="${index < 9 ? 'eager' : 'lazy'}"></a>`).join('');

    return `<a href="#roadmap" class="skip">${ui.skip}</a>
    <header class="site-header">
      <div class="nav-row wrap">
        <a class="small-brand" href="#top" title="${ui.brand}" aria-label="${ui.home}">${logo()}</a>
        <nav class="header-links mono" aria-label="${ru ? 'Разделы' : 'Sections'}">
          <a href="#projects">${projectsLabel}</a>
          <a href="#roadmap">${countriesLabel}</a>
          <a href="#programme">${ru ? 'Программа' : 'Programme'}</a>
          <a href="#partnership">${cta}</a>
          <a class="header-cta" href="${partnership}">${ru ? 'Заявка' : 'Enquire'} ${arrow('↗')}</a>
        </nav>
        <div class="controls mono">
          <div class="languages" role="group" aria-label="${ui.languages}">
            <button data-lang="ru" lang="ru" aria-label="Русский" aria-pressed="${ru}">RU</button>
            <button data-lang="en" lang="en" aria-label="English" aria-pressed="${!ru}">EN</button>
          </div>
          <button type="button" data-action="effects" class="fx-switch" aria-pressed="true" aria-label="${ui.effects}" title="${ui.effects}">
            <span aria-hidden="true">VHS</span>
          </button>
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1">
      <section id="top" class="intro" aria-label="${esc(hero.eyebrow)}">
        <div class="intro-stage">
          <div class="intro-camera">
            <div class="intro-grid" aria-hidden="true"></div>
            <canvas class="intro-globe" aria-hidden="true"></canvas>
            <div class="poster-window">
              <div id="projects" class="intro-posters" role="group" tabindex="-1" aria-label="${ui.posters}">${posters}</div>
            </div>
            <div class="intro-logo" aria-hidden="true">${logo()}</div>
            <canvas class="intro-pixels" aria-hidden="true"></canvas>
            <div class="intro-copy">
              <span class="intro-extra eyebrow">${esc(hero.eyebrow)}</span>
              <h1 id="intro-title" data-intro-type>${esc(hero.title)}</h1>
              <span class="static-audience">${esc(hero.audience)}</span>
              <p data-intro-type>${esc(hero.lead)}</p>
              <div class="intro-scale">${hero.scale.map(([value, name]) =>
                `<div><strong class="mono">${esc(value)}</strong> ${esc(name)}</div>`).join('')}</div>
              <a class="button primary" href="#pilot">${esc(hero.next)} ${arrow('↓')}</a>
            </div>
            <div class="intro-caption">
              <p class="eyebrow">${esc(hero.eyebrow)}</p>
              <p class="intro-offer">${esc(hero.offer)}</p>
              <p class="intro-audience">${esc(hero.audience)}</p>
              <div class="intro-launch mono">
                <a href="#projects">${icon('grid')}${ru ? 'Все проекты' : 'All projects'}</a>
                <a href="#projects" data-map-random>${icon('shuffle')}${ru ? 'Случайный проект' : 'Random project'}</a>
              </div>
            </div>
          </div>
          <div class="intro-playback mono" hidden>
            <button type="button" class="scroll-guide" data-intro-step>${arrow('↓')} <span></span></button>
            <input class="intro-progress" type="range" min="0" max="1000" step="1" value="0" aria-label="${ru ? 'Перемотка заставки' : 'Seek intro'}">
            <button type="button" data-intro-toggle></button>
            <button type="button" data-intro-skip>${ru ? 'Пропустить' : 'Skip'} ${arrow('⇥')}</button>
          </div>
          ${mapBar(ru)}
        </div>
      </section>
      ${marketSection(roadmap, lang, c.projects.items)}
      ${programmeSection(c)}
      ${partnershipSection(c, lang)}
      ${window.IRI_SIGNOFF.render(lang, logo())}
    </main>
    <dialog id="poster-dialog" aria-labelledby="dialog-title">
      <div class="dialog-header">
        <h2 id="dialog-title" class="eyebrow" data-frame-type></h2>
        <button data-action="close" class="button" autofocus>${ui.close} ×</button>
      </div>
      <div class="project-layout">
        <a id="full-poster-link" class="project-art" target="_blank" rel="noopener" aria-label="${projectLabels[lang].full}" title="${projectLabels[lang].full}">
          <img id="full-poster" alt="">
        </a>
        <div class="project-distribution">
          <h3 class="eyebrow" data-frame-type>${projectLabels[lang].routes}</h3>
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
      <h2 class="eyebrow">${esc(p.title)}</h2>
      <div class="project-layout"><a href="${esc(p.image)}" class="project-art" aria-label="${projectLabels[lang].full}">
        <img src="${esc(p.thumb)}" width="${p.width}" height="${p.height}" alt="${esc(p.title)}" loading="lazy"></a>
        <div class="project-distribution"><h3 class="eyebrow">${projectLabels[lang].routes}</h3>${projectRoutes(roadmap, p, lang)}</div>
      </div>
      <a href="#projects">${projectLabels[lang].back} ${arrow('↑')}</a>
    </article>`).join('')}</noscript>`;
  }

  window.IRI_RENDER = {page, esc, atlasGroups, atlasDetail, regionName, pageNav, regionNav, regionMap, regionPage, projectList, projectRoutes, linkedProjects, relatedProjects, relatedFrame, interactiveDetail};
})();
