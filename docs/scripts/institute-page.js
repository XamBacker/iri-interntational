(() => {
  const {esc, regionNav, regionMap} = window.IRI_RENDER;
  const labels = {
    ru: {sources: 'Список использованных источников', note: 'Источник', access: 'дата обращения'},
    en: {sources: 'References', note: 'Reference', access: 'accessed'}
  };

  function richText(text) {
    return esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  function referenceLinks(numbers, label) {
    if (!numbers?.length) return '';
    return ' <sup>' + numbers.map(number => `<a class="institute-citation" data-institute-note
      href="#source-${number}" aria-label="${label} ${number}">[${number}]</a>`).join(' ') + '</sup>';
  }

  function bibliography(sources, lang) {
    return `<footer class="institute-footer">
      <details class="institute-sources" id="institute-sources">
        <summary class="eyebrow">${labels[lang].sources}</summary>
        <ol>${sources.map((source, index) => {
          const attribution = source.organization ? ' // ' + esc(source.organization) : '';
          const date = source.publicationDate || source.year;
          const published = date ? ' — ' + esc(date) + '.' : '';
          const accessed = source.accessDate ? ` (${labels[lang].access}: ${esc(source.accessDate)})` : '';
          return `<li id="source-${index + 1}" tabindex="-1">${esc(source.title.replace(/\.$/, ''))}${attribution}.${published}
            — URL: <a href="${esc(source.url)}">${esc(source.url)}</a>${accessed}.</li>`;
        }).join('')}</ol>
      </details>
    </footer>`;
  }

  function content(sections, noteLabel) {
    const notes = numbers => referenceLinks(numbers, noteLabel);
    return sections.map(section => {
      const paragraphs = (section.paragraphs || [])
        .map(paragraph => `<p>${richText(paragraph.text)}${notes(paragraph.refs)}</p>`);
      const items = (section.items || []).map(item =>
        `<li><strong>${esc(item.title)}</strong> ${richText(item.text)}${notes(item.refs)}</li>`);
      const elements = [`<h2 class="eyebrow">${esc(section.title)}</h2>`, ...paragraphs];
      if (items.length) elements.push(`<ul>${items.join('')}</ul>`);
      return `<section class="institute-section">
          ${elements.join('\n          ')}
        </section>`;
    }).join('\n        ');
  }

  function render(roadmap, place, projects, lang) {
    const data = window.IRI_INSTITUTES[place.id];
    const art = window.IRI_INSTITUTE_ART[place.id];
    const profile = data[lang];

    return `<main class="institute-shell">
      <article class="institute-screen" aria-labelledby="institute-name">
        ${regionNav('practice-' + place.id, lang)}
        <header class="institute-hero">
          <div class="institute-title">
            <h1 class="sr-only" id="institute-name">${esc(profile.title)}</h1>
            <pre class="institute-wordmark" aria-hidden="true" style="--ascii-columns:${art.columns}"><span class="terminal-logo-outline">${esc(art.outline)}</span><span class="terminal-logo-face">${esc(art.title)}</span></pre>
            <p class="institute-name" aria-hidden="true">${esc(profile.title)}</p>
          </div>
          ${regionMap('practices', place, lang)}
        </header>
        <div class="institute-content">
          ${content(profile.sections, labels[lang].note)}
        </div>
        <p class="institute-application">${esc(place.text)} <a href="../index.html?lang=${lang}#programme">${lang === 'ru' ? 'К программе ИРИ' : 'Explore IRI’s programme'} <span aria-hidden="true">↗</span></a></p>
        ${bibliography(data.sources, lang)}
      </article>
      ${window.IRI_SITE_MAP.render({lang, roadmap, projects, current: place.id})}
    </main>`;
  }

  window.IRI_INSTITUTE_PAGE = {render};
})();
