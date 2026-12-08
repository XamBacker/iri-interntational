(() => {
  'use strict';
  const data = window.IRI_CONTENT;
  const root = document.getElementById('app');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = selector => document.querySelector(selector);
  const consent = $('#cookie-dialog');
  const cookieKey = 'iri-cookie-choice';
  const cookieChoices = ['all', 'necessary', 'none'];
  let lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  let siteStarted = false;
  let effects = true, intro = null, reveals = null, opened = null, opener = null, returnHash = '';
  let globe = null, atlasGroup = 'pilot';
  const atlasGroups = window.IRI_RENDER.atlasGroups;
  const atlasSelection = {};
  let linked = [], frameIndex = 0, finishTyping;
  const atlasArrival = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      atlasArrival.unobserve(target);
      if (!effects || reduce.matches) continue;
      if (target.classList.contains('atlas-arriving')) {
        target.classList.remove('atlas-arriving');
        void target.offsetWidth;
      }
      target.classList.add('atlas-arriving');
    }
  });

  function savedCookieChoice() {
    try { return localStorage.getItem(cookieKey); }
    catch { return null; }
  }

  function showConsent() {
    consent.lang = lang;
    consent.innerHTML = window.IRI_RENDER.cookieChoices(lang);
    consent.setAttribute('closedby', siteStarted ? 'closerequest' : 'none');
    if (!siteStarted) root.inert = true;
    consent.showModal();
  }

  consent.addEventListener('keydown', event => {
    if (!siteStarted && event.key === 'Escape') event.preventDefault();
  });
  consent.addEventListener('cancel', event => {
    if (!siteStarted) event.preventDefault();
  });
  consent.addEventListener('close', () => {
    if (!siteStarted && !consent.open) consent.showModal();
  });
  consent.addEventListener('click', event => {
    const choice = event.target.closest('[data-cookie-choice]')?.dataset.cookieChoice;
    if (!cookieChoices.includes(choice)) return;
    try { localStorage.setItem(cookieKey, choice); }
    catch { /* The choice still applies while this page is open. */ }
    consent.close();
    if (!siteStarted) startSite(true);
  });

  function typeAtlasFrame(container) {
    finishTyping?.();
    finishTyping = effects && !reduce.matches ? window.IRI_REVEALS.typeFrame(container) : null;
  }

  function showRelatedFrame(index) {
    frameIndex = (index + linked.length) % linked.length;
    const project = linked[frameIndex];
    const frame = $('.related-project-frame');
    const restoreFocus = frame.contains(document.activeElement);
    frame.innerHTML = window.IRI_RENDER.relatedFrame(project, atlasSelection[atlasGroup], lang);
    if (restoreFocus) $('#related-project-link').focus({preventScroll:true});
    const count = (frameIndex + 1) + ' / ' + linked.length;
    $('[data-related-count]').textContent = count;
    $('#atlas-announcement').textContent = project.title + ' · ' + count;
    typeAtlasFrame(frame);
  }

  function setRelated(open, focus = true, index = frameIndex) {
    const drawer = $('#related-drawer');
    if (!drawer) return;
    const trigger = $('[data-related-open]');
    const front = $('.atlas-front');
    $('#atlas-detail').classList.toggle('drawer-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    drawer.inert = !open;
    front.inert = open;
    if (open) showRelatedFrame(index);
    else {
      typeAtlasFrame(front);
      $('#atlas-announcement').textContent = front.querySelector('.atlas-context').textContent;
    }
    if (focus) (open ? $('[data-related-close]') : trigger).focus({preventScroll:true});
  }

  function syncEffects() {
    const enabled = effects;
    document.body.classList.toggle('quiet', !enabled);
    document.body.classList.toggle('reduce-motion', reduce.matches);
    const button = $('[data-action="effects"]');
    button.setAttribute('aria-pressed', String(enabled));
    intro?.refresh();
    reveals?.refresh();
    if (!enabled || reduce.matches) finishTyping?.();
  }
  function filterMarkets(filter) {
    for (const button of document.querySelectorAll('[data-market-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.marketFilter === filter));
    }
    for (const card of document.querySelectorAll('[data-market-regions]')) {
      card.hidden = filter !== 'all' && !card.dataset.marketRegions.split(' ').includes(filter);
    }
  }

  function selectPlace(id, animate = true) {
    const roadmap = data[lang].roadmap;
    const group = atlasGroups.find(key => roadmap[key].some(place => place.id === id));
    if (!group || !globe) return;
    const places = roadmap[group];
    const place = places.find(item => item.id === id);
    atlasGroup = group;
    atlasSelection[group] = id;
    for (const step of document.querySelectorAll('[data-atlas-step]')) {
      step.disabled = places.length < 2;
    }
    $('#atlas-intro').hidden = id !== 'abkhazia';
    for (const button of document.querySelectorAll('[data-atlas-group]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasGroup === group));
    }
    linked = group === 'practices' ? [] : window.IRI_RENDER.linkedProjects(data[lang].projects.items, id);
    frameIndex = 0;
    const detail = $('#atlas-detail');
    detail.classList.remove('drawer-open');
    detail.innerHTML = window.IRI_RENDER.interactiveDetail(roadmap, group, place, linked, lang);
    $('#atlas-announcement').textContent = place.market || place.name;
    typeAtlasFrame(detail.querySelector('.atlas-front'));
    atlasArrival.observe(detail);
    $('#market-globe').setAttribute('aria-label', roadmap.globe.label + ' · ' + (place.city ? place.name + ' · ' + place.city : place.market || place.name));
    globe.select(id, {animate});
  }

  function mountAtlas(restoring) {
    const roadmap = data[lang].roadmap;
    const stage = $('.atlas-stage');
    if (!window.IRI_GLOBE || !window.IRI_WORLD) return;
    const places = atlasGroups.flatMap(group => roadmap[group].map(place => ({
      ...window.IRI_GLOBE_PLACES[place.id], id: place.id, group, label: place.city || place.market || place.name
    })));
    stage.hidden = false;
    globe = window.IRI_GLOBE.mount($('#market-globe'), {
      getPlaces: () => places, onPick: selectPlace, reducedMotion: reduce
    });
    if (!globe) { stage.hidden = true; return; }
    $('#roadmap').classList.add('atlas-ready');
    atlasArrival.observe($('.market-heading'));
    for (const button of document.querySelectorAll('[data-atlas-card]')) {
      button.hidden = false;
      button.previousElementSibling.hidden = true;
    }
    selectPlace(atlasSelection[atlasGroup] || roadmap[atlasGroup][0].id, !restoring);
  }

  function render(replace = true) {
    const marketFilter = $('[data-market-filter][aria-pressed="true"]')?.dataset.marketFilter ?? 'all';
    const practicesOpen = $('.market-practices')?.open ?? false;
    const hadGlobe = Boolean(globe);
    const relatedId = $('#atlas-detail')?.classList.contains('drawer-open') ? linked[frameIndex]?.id : null;
    const directoryOpen = hadGlobe && $('.market-directory').open;
    atlasArrival.disconnect();
    globe?.destroy();
    globe = null;
    intro?.destroy();
    reveals?.destroy();
    intro = reveals = null;
    if (opened) close(false, false);
    if (replace) root.innerHTML = window.IRI_RENDER.page(lang);
    document.documentElement.lang = lang;
    document.title = data[lang].meta.title;
    $('meta[name="description"]').content = data[lang].meta.description;
    $('.market-practices').open = practicesOpen;
    mountAtlas(hadGlobe);
    const retained = linked.findIndex(project => project.id === relatedId);
    if (relatedId && retained >= 0) setRelated(true, false, retained);
    if (globe) $('.market-directory').open = directoryOpen;
    $('.market-filters').hidden = false;
    filterMarkets(marketFilter);
    $('[data-action="copy-email"]').hidden = false;
    $('[data-action="cookie-settings"]').hidden = typeof consent.showModal !== 'function';
    syncEffects();
    intro = window.IRI_INTRO.mount($('#top'), {
      reducedMotion: reduce, effectsEnabled: () => effects, onInterfaceChange: setInterface
    });
    reveals = window.IRI_REVEALS.mount(root, {reducedMotion: reduce, effectsEnabled: () => effects});
    const dialog = $('#poster-dialog');
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) close();
    });
  }
  function show(id, trigger=null, changeURL=true) {
    const {projects, roadmap} = data[lang];
    const p = projects.items.find(item => item.id === id);
    if (!p) return;
    const list = window.IRI_RENDER.projectList(projects.items);
    const index = list.findIndex(item => item.id === (p.projectId || id));
    const project = list[index];
    if (!opened) {
      opener = trigger;
      const place = trigger?.closest('[data-projects-market]')?.dataset.projectsMarket;
      if (place) returnHash = roadmap.pilot.some(pilot => pilot.id === place) ? '#pilot' : '#market-' + place;
      else returnHash = location.hash.startsWith('#project-') || location.hash === '#portfolio' ? '#projects' : location.hash || '#projects';
    }
    opened = id;
    $('#dialog-title').textContent = project.title;
    const image = $('#full-poster');
    image.src = p.image;
    image.alt = p.title;
    $('#full-poster-link').href = p.image;
    $('#project-routes').innerHTML = window.IRI_RENDER.projectRoutes(roadmap, project.routes, lang);
    $('#poster-count').textContent = (index + 1) + ' / ' + list.length;
    const dialog = $('#poster-dialog');
    if (!dialog.open) { dialog.showModal(); document.body.style.overflow='hidden'; }
    dialog.scrollTop = 0;
    if (changeURL && location.hash !== '#project-'+id) {
      const url = new URL(location.href); url.hash = 'project-'+id; history.pushState(null,'',url);
    }
  }
  function close(restore=true, rewriteURL=true) {
    const posterId = opened;
    $('#poster-dialog')?.close(); document.body.style.overflow=''; opened=null;
    if (rewriteURL && location.hash.startsWith('#project-')) {
      const url = new URL(location.href); url.hash=returnHash; history.replaceState(null,'',url);
    }
    if (restore) {
      if (returnHash === '#projects' && (!opener || opener.closest('[inert]') || !opener.getClientRects().length)) {
        intro?.goToPosters({behavior:'instant'});
        intro?.refresh();
      }
      const target = opener?.isConnected ? opener : document.getElementById('scene-' + posterId) || $('#projects');
      target?.focus({preventScroll:true});
    }
    opener=null; intro?.refresh();
  }
  function adjacent(direction) {
    const items = data[lang].projects.items;
    const id = items.find(item => item.id === opened)?.projectId || opened;
    const list = window.IRI_RENDER.projectList(items);
    const index = list.findIndex(item => item.id === id);
    show(list[(index+direction+list.length)%list.length].id,null,false);
    const url=new URL(location.href); url.hash='project-'+opened; history.replaceState(null,'',url);
  }

  function setInterface(visible) {
    document.body.classList.toggle('intro-interface-hidden', !visible);
    $('.site-header').inert = !visible;
  }

  async function copyEmail() {
    const email = $('#contact-email');
    const status = $('#copy-status');
    const {copied, selected} = data[lang].contact;
    try {
      await navigator.clipboard.writeText(window.IRI_CONTACT.email);
      status.textContent = copied;
    } catch {
      const selection = window.getSelection();
      if (!email.isConnected || !selection) return;
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = selected;
    }
  }

  document.addEventListener('click', event => {
    if (!siteStarted) return;
    const el=event.target.closest('a,button'); if (!el) return;
    if (el.getAttribute('href') === '#projects' && intro && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      if (location.hash !== '#projects') history.pushState(null, '', '#projects');
      intro.goToPosters({behavior:reduce.matches ? 'instant' : 'smooth'});
      return;
    }
    const hash = el.getAttribute('href');
    const destination = atlasLocation(hash);
    if (destination && (globe || el.dataset.projectMarket) && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      const sourceProject = data[lang].projects.items.find(project => project.id === opened)?.projectId || opened;
      if (opened) close(false, false);
      if (location.hash !== hash) history.pushState(null, '', hash);
      const behavior = reduce.matches ? 'instant' : 'smooth';
      if (globe) {
        selectPlace(destination);
        const index = linked.findIndex(project => project.id === sourceProject);
        if (el.dataset.projectMarket && index >= 0) setRelated(true, true, index);
        else $('#pilot').focus({preventScroll:true});
        $('#roadmap').scrollIntoView({behavior});
      } else {
        const target = document.getElementById(hash.slice(1));
        if (target.closest('.market-directory')) {
          $('.market-directory').open = true;
          filterMarkets('all');
        }
        target.tabIndex = -1;
        target.focus({preventScroll:true});
        target.scrollIntoView({behavior});
      }
      return;
    }
    if (el.dataset.lang) {
      const savedY=scrollY, id=opened, openerId=opener?.id, savedReturn=returnHash;
      lang=el.dataset.lang;
      const url=new URL(location.href); url.searchParams.set('lang',lang); history.replaceState(null,'',url);
      render();
      if (id) { show(id,document.getElementById(openerId),false); returnHash=savedReturn; }
      else requestAnimationFrame(() => {
        scrollTo({top: savedY, behavior: 'instant'});
        $(`[data-lang="${lang}"]`).focus({preventScroll: true});
      });
      return;
    }
    if (el.dataset.marketFilter) {
      filterMarkets(el.dataset.marketFilter);
      return;
    }
    if (el.hasAttribute('data-related-open') || el.hasAttribute('data-related-close')) {
      setRelated(el.hasAttribute('data-related-open'));
      return;
    }
    if (el.dataset.relatedStep) {
      showRelatedFrame(frameIndex + Number(el.dataset.relatedStep));
      return;
    }
    if (globe && el.dataset.atlasGroup) {
      const group = el.dataset.atlasGroup;
      selectPlace(atlasSelection[group] || data[lang].roadmap[group][0].id);
      return;
    }
    if (globe && el.dataset.atlasStep) {
      const places = data[lang].roadmap[atlasGroup];
      const index = places.findIndex(place => place.id === atlasSelection[atlasGroup]);
      selectPlace(places[(index + Number(el.dataset.atlasStep) + places.length) % places.length].id);
      return;
    }
    if (globe && el.hasAttribute('data-atlas-reset')) {
      globe.select(atlasSelection[atlasGroup]);
      return;
    }
    if (globe && el.dataset.atlasCard) {
      selectPlace(el.dataset.atlasCard);
      $('[data-atlas-group][aria-pressed="true"]').focus({preventScroll:true});
      $('#roadmap').scrollIntoView({behavior: reduce.matches ? 'instant' : 'smooth', block:'start'});
      return;
    }
    if (el.dataset.project) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0) return;
      event.preventDefault(); show(el.dataset.project,el); return;
    }
    const action=el.dataset.action;
    if (action==='cookie-settings') showConsent();
    if (action==='effects') { effects=!effects; syncEffects(); }
    if (action==='copy-email') void copyEmail();
    if (action==='close') close();
    if (action==='previous') adjacent(-1);
    if (action==='next') adjacent(1);
  });
  document.addEventListener('keydown', event => {
    if (opened && ['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); adjacent(event.key==='ArrowRight'?1:-1); }
    else if (!opened && event.target.closest('.drawer-open .related-drawer')) {
      if (event.key === 'Escape') { event.preventDefault(); setRelated(false); }
      if (linked.length > 1 && ['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault();
        showRelatedFrame(frameIndex + (event.key === 'ArrowRight' ? 1 : -1));
      }
    }
  });
  function atlasLocation(hash) {
    const roadmap = data[lang].roadmap;
    if (hash === '#pilot' || hash === '#roadmap') return roadmap.pilot[0].id;
    if (hash === '#markets') return atlasSelection.markets || roadmap.markets[0].id;
    if (hash?.startsWith('#market-')) return roadmap.markets.find(place => '#market-' + place.id === hash)?.id;
    return null;
  }
  function restoreFragment(initial = false) {
    let hash = location.hash;
    if (hash === '#portfolio') {
      const url = new URL(location.href);
      url.hash = 'projects';
      history.replaceState(null, '', url);
      hash = '#projects';
    }
    if (hash.startsWith('#project-')) { show(hash.slice(9), null, false); return; }
    if (opened) close(true, false);
    if (hash === '#projects') { intro?.goToPosters({behavior:'instant'}); return; }
    const destination = globe && atlasLocation(hash);
    if (destination) {
      if (atlasSelection[atlasGroup] !== destination) selectPlace(destination);
      $('#roadmap').scrollIntoView({behavior:'instant'});
      return;
    }
    if (initial && hash) document.getElementById(hash.slice(1))?.scrollIntoView({behavior:'instant'});
  }
  window.addEventListener('hashchange', () => { if (siteStarted) restoreFragment(); });
  window.addEventListener('pageshow', () => intro?.refresh());
  reduce.addEventListener('change', () => { if (siteStarted) syncEffects(); });
  function startSite(fromConsent = false) {
    siteStarted = true;
    root.inert = false;
    try {
      render(lang !== document.documentElement.lang);
      if (fromConsent && (!location.hash || location.hash === '#top')) {
        scrollTo({top:0, behavior:'instant'});
      }
      requestAnimationFrame(() => restoreFragment(true));
    } finally {
      document.documentElement.classList.remove('consent-pending', 'intro-pending');
    }
  }
  if (typeof consent.showModal === 'function' && !cookieChoices.includes(savedCookieChoice())) showConsent();
  else startSite();
})();
