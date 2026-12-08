/* Only the consent dialog and its stylesheet are active before playback. */
(() => {
  'use strict';
  const key = 'iri-cookie-choice';
  const dialog = document.getElementById('cookie-dialog');
  const root = document.getElementById('app');
  const english = document.getElementById('cookie-en');
  const resources = document.getElementById('site-resources')?.content;
  const russian = dialog.innerHTML;
  let lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* The gate also works without storage. */ }
  let active = !resources;
  let loading = false;
  let failed = false;

  function open(language = lang) {
    lang = language;
    dialog.lang = lang;
    dialog.innerHTML = lang === 'en' ? english.innerHTML : russian;
    dialog.querySelector('[data-cookie-paused]').hidden = choice !== 'none';
    dialog.querySelector('[data-cookie-error]').hidden = !failed;
    dialog.setAttribute('closedby', active ? 'closerequest' : 'none');
    if (!active) root.inert = true;
    if (!dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  function close() {
    if (dialog.close) dialog.close();
    else dialog.removeAttribute('open');
  }

  function loadAsset(source) {
    return new Promise((resolve, reject) => {
      const element = document.createElement(source.localName);
      element.onload = resolve;
      element.onerror = reject;
      if (source.localName === 'script') {
        // Classic scripts can download together but must execute in manifest order.
        element.async = false;
        element.src = source.getAttribute('src');
      } else {
        element.rel = 'stylesheet';
        element.href = source.getAttribute('href');
      }
      document.head.append(element);
    });
  }

  async function start() {
    if (loading) return;
    if (failed) { location.reload(); return; }
    loading = true;
    dialog.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const classes = document.documentElement.classList;
    try {
      if (window.IntersectionObserver && window.ResizeObserver && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        classes.add('intro-pending');
      }
      await Promise.all(Array.from(resources.querySelectorAll('link'), loadAsset));
      await Promise.all(Array.from(resources.querySelectorAll('script'), loadAsset));
      active = true;
      root.inert = false;
      close();
      classes.remove('consent-pending', 'intro-pending');
    } catch {
      failed = true;
      open();
    } finally { loading = false; }
  }

  dialog.addEventListener('cancel', event => { if (!active) event.preventDefault(); });
  dialog.addEventListener('close', () => { if (!active && !dialog.open) open(); });
  dialog.addEventListener('click', event => {
    const value = event.target.closest('[data-cookie-choice]')?.dataset.cookieChoice;
    if (loading || !['all', 'necessary', 'none'].includes(value)) return;
    choice = value;
    try { localStorage.setItem(key, value); } catch { /* Apply the selection for this visit. */ }
    if (value === 'none') {
      if (active && resources) location.reload();
      else if (active) close();
      else dialog.querySelector('[data-cookie-paused]').hidden = false;
    } else if (active) close();
    else start();
  });

  window.IRI_CONSENT = {open};
  // The public policy can be read before a visitor makes any choice.
  if (!resources) return;
  if (choice === 'necessary' || choice === 'all') start();
  else open();
})();
