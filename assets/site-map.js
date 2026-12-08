(() => {
  const labels = {
    ru: {
      title: 'Карта сайта', projects: 'Проекты', gallery: 'Открыть галерею', regions: 'Регионы',
      structure: 'Структура', home: 'Главная', partnership: 'Обсудить партнёрство', map: 'Карта',
      cookies: 'Настройки Cookies', privacy: 'Политика обработки персональных данных'
    },
    en: {
      title: 'Site map', projects: 'Projects', gallery: 'Open gallery', regions: 'Regions',
      structure: 'Structure', home: 'Home', partnership: 'Discuss a partnership', map: 'Map',
      cookies: 'Cookie preferences', privacy: 'Personal data policy'
    }
  };

  function render({lang, roadmap, projects, current, policyPage = false}) {
    const {esc, projectList} = window.IRI_RENDER;
    const ui = labels[lang];
    const nested = Boolean(current);
    const landing = !nested && !policyPage;
    const prefix = nested ? '../' : '';
    const index = landing ? '' : `${prefix}index.html?lang=${lang}`;
    const partnership = `${prefix}partnership.html?lang=${lang}`;
    const privacy = `${prefix}privacy.html?lang=${lang}`;
    const section = fragment => index + '#' + fragment;
    const anchor = id => id && landing ? ` id="${esc(id)}"` : '';
    const link = (label, href, attributes = '', title = false) =>
      `<a class="site-map-link${title ? ' eyebrow' : ''}" href="${esc(href)}"${attributes}>${esc(label)}</a>`;
    const leaf = (label, href, id) => `<li${anchor(id)}>${link(label, href)}</li>`;
    const column = (label, children, listClass) => `<div class="site-map-column">
      <h2 class="site-map-label eyebrow">${esc(label)}</h2>
      <ul class="${listClass}" role="list">${children.join('')}</ul>
    </div>`;
    const region = (place, label, fragment, alias) => {
      const directory = nested ? '' : 'regions/';
      const href = `${directory}${encodeURIComponent(place.id)}.html?lang=${lang}`;
      const active = place.id === current ? ' aria-current="page"' : '';
      return `<li${anchor(fragment)}>${link(label, href, anchor(alias) + active, true)}</li>`;
    };
    const gallery = [
      leaf(ui.gallery, section('projects')),
      ...projectList(projects).map(project => {
        const attrs = landing ? ` data-project="${esc(project.id)}" aria-haspopup="dialog"` : '';
        return `<li>${link(project.title, section('project-' + project.id), attrs, true)}</li>`;
      })
    ];
    const regions = [
      ...roadmap.pilot.map(place => region(place, place.name)),
      ...roadmap.markets.map((place, position) => region(place, place.name, 'market-' + place.id, position === 0 && 'markets')),
      ...roadmap.practices.map((place, position) =>
        region(place, `${place.name} · ${place.market}`, 'practice-' + place.id, position === 0 && 'practices'))
    ];
    return `<nav id="site-map" class="site-map wrap" aria-label="${esc(ui.title)}">
      ${column(ui.projects, gallery, 'site-map-projects')}
      ${column(ui.regions, regions, 'site-map-regions')}
      <div class="site-map-column"${anchor('model')}>
        <h2 class="site-map-label eyebrow">${esc(ui.structure)}</h2>
        <ul class="site-map-structure" role="list">
          ${leaf(ui.home, section('top'))}
          <li${anchor('contact')}>${link(ui.partnership, partnership, anchor('partnership'))}</li>
          ${leaf(ui.map, section('roadmap'))}
          <li><button type="button" class="site-map-link" data-action="cookie-settings"
            aria-haspopup="dialog" hidden>${esc(ui.cookies)}</button></li>
          <li>${link(ui.privacy, privacy, policyPage ? ' aria-current="page"' : '')}</li>
        </ul>
      </div>
    </nav>`;
  }

  window.IRI_SITE_MAP = {render};
})();
