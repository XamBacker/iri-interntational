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
    const column = (label, children, listClass, id) => `<div class="site-map-column"${anchor(id)}>
      <h2 class="site-map-label eyebrow">${esc(label)}</h2>
      <ul class="${listClass}" role="list">${children.join('')}</ul>
    </div>`;
    const region = (place, fragment, alias) => {
      const href = `${nested ? '' : 'regions/'}${encodeURIComponent(place.id)}.html?lang=${lang}`;
      const active = place.id === current ? ' aria-current="page"' : '';
      return `<li${anchor(fragment)}>${link(place.name, href, anchor(alias) + active, place.market)}</li>`;
    };
    const gallery = [
      `<li>${link(ui.gallery, section('projects'))}</li>`,
      ...projectList(projects).sort((a, b) => a.title.localeCompare(b.title, lang)).map(project => {
        const attrs = landing ? ` data-project="${esc(project.id)}" aria-haspopup="dialog"` : '';
        return `<li>${link(project.title, section('project-' + project.id), attrs)}</li>`;
      })
    ];
    const regions = [
      ...roadmap.pilot.map(place => region(place)),
      ...roadmap.markets.map((place, i) => region(place, 'market-' + place.id, i === 0 && 'markets'))
    ];
    const institutes = roadmap.practices.map((place, i) => region(place, 'practice-' + place.id, i === 0 && 'practices'));
    const structure = [
      `<li${anchor('contact')}>${link(ui.discuss, partnership, anchor('partnership'))}</li>`,
      `<li>${link(ui.home, section('top'))}</li>`,
      `<li>${link(ui.map, section('roadmap'))}</li>`,
      `<li>${link(ui.privacy, privacy, policyPage ? ' aria-current="page"' : '')}</li>`
    ];
    return `<nav id="site-map" class="site-map wrap" aria-label="${esc(ui.title)}">
      ${column(ui.projects, gallery, 'site-map-projects')}
      ${column(ui.regions, regions, 'site-map-regions')}
      ${column(ui.institutes, institutes, 'site-map-institutes')}
      ${column(ui.partnership, structure, 'site-map-structure', 'model')}
    </nav>`;
  }

  window.IRI_SITE_MAP = {render};
})();
