(() => {
  const lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  const profile = document.getElementById('region-' + lang);
  const app = document.getElementById('app');
  if (profile) {
    const {title, description} = profile.dataset;
    document.documentElement.lang = lang;
    document.title = title;
    document.querySelector('meta[name="description"]').content = description;
    document.querySelector('meta[property="og:title"]').content = title;
    document.querySelector('meta[property="og:description"]').content = description;
    document.querySelector('meta[property="og:locale"]').content = lang === 'ru' ? 'ru_RU' : 'en_US';
    app.replaceChildren(profile.content.cloneNode(true));
  }
  const sources = app.querySelector('.institute-sources');
  const cookie = app.querySelector('[data-action="cookie-settings"]');
  if (cookie) {
    cookie.hidden = false;
    cookie.addEventListener('click', () => window.IRI_CONSENT.open(lang));
  }

  function showFragment(hash) {
    const target = document.getElementById(hash.slice(1));
    if (target && sources?.contains(target)) sources.open = true;
    return target;
  }
  app.addEventListener('click', event => {
    const note = event.target.closest('a[data-institute-note]');
    if (note && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      showFragment(note.hash);
    }
  });
  window.addEventListener('hashchange', () => {
    if (/^#source-/.test(location.hash)) showFragment(location.hash)?.scrollIntoView();
  });
  if (location.hash) requestAnimationFrame(() => showFragment(location.hash)?.scrollIntoView());

  const motion = window.IRI_REVEALS;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!motion || reduce.matches || !('IntersectionObserver' in window)) return;
  const cards = [...app.querySelectorAll('.region-project-grid .atlas-project-frame')];
  if (!cards.length) return;
  const playing = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.removeAttribute('data-project-waiting');
      const animation = motion.openFrame(target);
      const finish = motion.typeFrames([target]);
      playing.set(target, () => { animation.cancel(); finish(); });
    }
  });
  for (const card of cards) {
    card.setAttribute('data-project-waiting', '');
    observer.observe(card);
  }

  function finishCard(card) {
    observer.unobserve(card);
    card.removeAttribute('data-project-waiting');
    playing.get(card)?.();
    playing.delete(card);
  }
  app.addEventListener('focusin', event => {
    const card = event.target.closest('.region-project-grid .atlas-project-frame');
    if (card) finishCard(card);
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches) cards.forEach(finishCard);
  });
  window.addEventListener('beforeprint', () => cards.forEach(finishCard));
})();
