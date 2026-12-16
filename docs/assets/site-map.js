(() => {
  const labels = {
    ru: {
      title: 'Карта сайта', projects: 'Проекты', gallery: 'Все постеры', regions: 'Страны',
      institutes: 'Институты', partnership: 'Партнёрство', discuss: 'Обсудить показ',
      home: 'Главная', map: 'Карта стран', privacy: 'Политика обработки персональных данных'
    },
    en: {
      title: 'Site map', projects: 'Projects', gallery: 'All posters', regions: 'Countries',
      institutes: 'Institutions', partnership: 'Partnerships', discuss: 'Discuss a screening',
      home: 'Home', map: 'Country map', privacy: 'Personal data policy'
    }
  };

  // Keep each initial in a single branch, even when titles change between languages.
  function titleRanges(projects, lang) {
    const groups = [];
    for (const project of projects.sort((a, b) => a.title.localeCompare(b.title, lang))) {
      const initial = project.title[0].toLocaleUpperCase(lang);
      if (groups.at(-1)?.initial !== initial) groups.push({initial, items: []});
      groups.at(-1).items.push(project);
    }
    const ranges = [];
    for (const {initial, items} of groups) {
      const range = ranges.at(-1);
      if (!range || range.items.length + items.length > 6) {
        ranges.push({first: initial, last: initial, items});
      } else {
        range.items.push(...items);
        range.last = initial;
      }
    }
    return ranges;
  }

  function render({lang, roadmap, projects, current, policyPage = false}) {
    const {esc, projectList} = window.IRI_RENDER;
    const ui = labels[lang];
    const nested = Boolean(current);
    const landing = !nested && !policyPage;
    const prefix = nested ? '../' : '';
    const index = landing ? '' : `${prefix}index.html?lang=${lang}`;
    const selected = nested ? encodeURIComponent(current) : '';
    const partnership = `${prefix}partnership.html?lang=${lang}` + (selected ? `&region=${selected}&from=${selected}` : '');
    const privacy = `${prefix}privacy.html?lang=${lang}`;
    const section = fragment => index + '#' + fragment;
    const anchor = id => id && landing ? ` id="${esc(id)}"` : '';
    const link = (label, href, attributes = '', market = '') =>
      `<a class="site-map-link" href="${esc(href)}"${attributes}>${esc(label)}${market ? ` <span>${esc(market)}</span>` : ''}</a>`;
    const branch = (label, children, listClass, id) => `<details class="site-map-column" open${anchor(id)}>
      <summary><h2 class="site-map-label eyebrow">${esc(label)}</h2></summary>
      <ul class="${listClass}" role="list">${children.join('')}</ul>
    </details>`;
    const region = (place, fragment, alias) => {
      const href = `${nested ? '' : 'regions/'}${encodeURIComponent(place.id)}.html?lang=${lang}`;
      const active = place.id === current ? ' aria-current="page"' : '';
      return `<li${anchor(fragment)}>${link(place.name, href, anchor(alias) + active, place.market)}</li>`;
    };
    const projectLink = project => {
      const attrs = landing ? ` data-project="${esc(project.id)}" aria-haspopup="dialog"` : '';
      return `<li>${link(project.title, section('project-' + project.id), attrs)}</li>`;
    };
    const gallery = [
      `<li>${link(ui.gallery, section('projects'))}</li>`,
      ...titleRanges(projectList(projects), lang).map(({first, last, items}, i) => {
        const range = first === last ? first : first + ' – ' + last;
        return `<li><details class="site-map-range"${i === 0 ? ' open' : ''}>
          <summary>${esc(range)} <span>(${items.length})</span></summary>
          <ul role="list">${items.map(projectLink).join('')}</ul>
        </details></li>`;
      })
    ];
    const regions = [
      `<li>${link(ui.map, section('roadmap'))}</li>`,
      ...roadmap.pilot.map(place => region(place)),
      ...roadmap.markets.map((place, i) => region(place, 'market-' + place.id, i === 0 && 'markets'))
    ];
    const institutes = roadmap.practices.map((place, i) => region(place, 'practice-' + place.id, i === 0 && 'practices'));
    const structure = [
      `<li${anchor('contact')}>${link(ui.discuss, partnership, anchor('partnership'))}</li>`,
      `<li>${link(ui.privacy, privacy, policyPage ? ' aria-current="page"' : '')}</li>`
    ];
    return `<nav id="site-map" class="site-map wrap" aria-label="${esc(ui.title)}">
      <div class="site-map-root"><a class="site-map-link" href="${esc(section('top'))}">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M1 8 9 1l8 7M3 6.5V16h4v-5h4v5h4V6.5"/>
        </svg>${esc(ui.home)}
      </a></div>
      <div class="site-map-tree">
        <div class="site-map-limb">
          ${branch(ui.projects, gallery, 'site-map-projects')}
          ${branch(ui.regions, regions, 'site-map-regions')}
        </div>
        <div class="site-map-limb">
          ${branch(ui.institutes, institutes, 'site-map-institutes')}
          ${branch(ui.partnership, structure, 'site-map-structure', 'model')}
        </div>
      </div>
    </nav>`;
  }

  window.IRI_SITE_MAP = {render};
})();
