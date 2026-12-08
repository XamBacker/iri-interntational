(() => {
  const labels = {
    ru: {
      title: 'Карта сайта', home: 'Главная', projects: 'Проекты', gallery: 'Открыть галерею',
      globe: 'Геоид', pilot: 'Пилот', markets: 'Рынки', practices: 'Институции',
      onGlobe: 'Показать на геоиде', partnership: 'Обсудить партнёрство', cookies: 'Настройки cookies'
    },
    en: {
      title: 'Site map', home: 'Home', projects: 'Projects', gallery: 'Open gallery',
      globe: 'Globe', pilot: 'Pilot', markets: 'Markets', practices: 'Institutions',
      onGlobe: 'Show on the globe', partnership: 'Discuss a partnership', cookies: 'Cookie preferences'
    }
  };

  function render({lang, roadmap, projects, current}) {
    const {esc, projectList} = window.IRI_RENDER;
    const ui = labels[lang];
    const nested = Boolean(current);
    const index = nested ? `../index.html?lang=${lang}` : '';
    const partnership = `${nested ? '../' : ''}partnership.html?lang=${lang}`;
    const section = fragment => index + '#' + fragment;
    const anchor = id => id && !nested ? ` id="${esc(id)}"` : '';
    const link = (label, href, attributes = '') =>
      `<a class="site-tree-link" href="${esc(href)}"${attributes}>${esc(label)}</a>`;
    const leaf = (label, href, id) => `<li${anchor(id)}>${link(label, href)}</li>`;
    const branch = (label, children, id) => `<li${anchor(id)}><details>
      <summary><span class="site-tree-toggle" aria-hidden="true"></span>${esc(label)}</summary>
      <ul role="list">${children.join('')}</ul>
    </details></li>`;
    const region = (place, label, fragment) => {
      const directory = nested ? '' : 'regions/';
      const href = `${directory}${encodeURIComponent(place.id)}.html?lang=${lang}`;
      const active = place.id === current ? ' aria-current="page"' : '';
      return `<li${anchor(fragment)}>${link(label, href, active)}</li>`;
    };
    const gallery = [
      leaf(ui.gallery, section('projects')),
      ...projectList(projects).map(project => {
        const attrs = nested ? '' : ` data-project="${esc(project.id)}" aria-haspopup="dialog"`;
        return `<li>${link(project.title, section('project-' + project.id), attrs)}</li>`;
      })
    ];
    const markets = [
      leaf(ui.onGlobe, section('markets')),
      ...roadmap.markets.map(place => region(place, place.name, 'market-' + place.id))
    ];
    const practices = [
      leaf(ui.onGlobe, section('practices')),
      ...roadmap.practices.map(place => region(place, `${place.name} · ${place.market}`, 'practice-' + place.id))
    ];
    return `<nav id="site-map" class="site-map wrap" aria-labelledby="site-map-heading">
      <h2 id="site-map-heading"><span${anchor('model')}>${esc(ui.title)}</span></h2>
      <ul class="site-tree" role="list">
        <li>${link(ui.home, section('top'))}
          <ul role="list">
            ${branch(ui.projects, gallery)}
            <li>${link(ui.globe, section('roadmap'))}
              <ul role="list">
                <li>${link(ui.pilot, section('pilot'))}
                  <ul role="list">${roadmap.pilot.map(place => region(place, [place.name, place.city].filter(Boolean).join(' · '))).join('')}</ul>
                </li>
                ${branch(ui.markets, markets, 'markets')}
                ${branch(ui.practices, practices, 'practices')}
              </ul>
            </li>
            <li${anchor('contact')}>${link(ui.partnership, partnership, anchor('partnership'))}</li>
            <li><button type="button" class="site-tree-link site-tree-cookie" data-action="cookie-settings"
              aria-haspopup="dialog" hidden>${esc(ui.cookies)}</button></li>
          </ul>
        </li>
      </ul>
    </nav>`;
  }

  window.IRI_SITE_MAP = {render};
})();
