(() => {
  'use strict';
  const data = window.IRI_CONTENT;
  const root = document.getElementById('app');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = selector => document.querySelector(selector);
  let lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  let effects = true, intro = null, reveals = null, opened = null, opener = null, returnHash = '';
  let globe = null, atlasGroup = 'pilot';
  const atlasGroups = window.IRI_RENDER.atlasGroups;
  const atlasSelection = {};
  const tourDuration = 12000;
  const cardOffsets = new WeakMap();
  let tourPlaces = [], tourPaused = false, atlasVisible = false, draggingGlobe = false;
  let latestTrack;
  let linked = [], frameIndex = 0, finishTyping;
  const atlasView = new IntersectionObserver(([entry]) => {
    atlasVisible = entry.intersectionRatio >= .2;
    scheduleTour();
  }, {threshold: .2});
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

  function stopTour() {
    globe?.stop();
  }

  function adjacentPlace(direction) {
    const index = tourPlaces.indexOf(atlasSelection[atlasGroup]);
    return tourPlaces[(index + direction + tourPlaces.length) % tourPlaces.length];
  }

  function scheduleTour() {
    stopTour();
    if (!globe || !atlasVisible || tourPaused || draggingGlobe || document.hidden || !effects || reduce.matches ||
        opened || $('#cookie-dialog[open]') || $('#atlas-detail.drawer-open')) return;
    globe.travel(adjacentPlace(1), {
      duration: tourDuration,
      onArrival(id) {
        selectPlace(id, false, false);
        scheduleTour();
      }
    });
  }

  function updateTourButton() {
    const button = $('[data-atlas-tour]');
    const enabled = !tourPaused && effects && !reduce.matches;
    button.disabled = !effects || reduce.matches;
    button.setAttribute('aria-pressed', String(enabled));
    button.title = lang === 'ru' ? (enabled ? 'Приостановить вращение' : 'Запустить вращение')
      : (enabled ? 'Pause rotation' : 'Start rotation');
    button.firstElementChild.textContent = enabled ? 'Ⅱ' : '▶';
  }

  function trackAtlas(frame) {
    latestTrack = frame;
    const {region, projects, center, radius} = frame;
    const svg = $('.atlas-tracking');
    const scene = svg.getBoundingClientRect();
    if (!scene.width || !scene.height) return;
    const map = $('#market-globe').getBoundingClientRect();
    const viewBox = `0 0 ${scene.width} ${scene.height}`;
    if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
    for (const [kind, point, selector] of [
      ['region', region, '.atlas-region'], ['projects', projects, '.atlas-projects-tracker']
    ]) {
      const marker = svg.querySelector('.track-' + kind);
      const card = $(selector);
      const visible = card && point?.depth > .04 &&
        point.x > 0 && point.x < map.width && point.y > 0 && point.y < map.height;
      marker.setAttribute('visibility', visible ? 'visible' : 'hidden');
      if (!card || !point || !radius) continue;
      const compact = scene.width < 950;
      const move = effects && !reduce.matches;
      const dx = move ? (point.x - center.x) / radius * (compact ? 4 : 30) : 0;
      const dy = move ? (point.y - center.y) / radius * (compact ? 8 : 26) : 0;
      const previous = cardOffsets.get(card) || [0, 0];
      const cardBox = card.getBoundingClientRect();
      const cardLeft = cardBox.left + dx - previous[0];
      const cardRight = cardBox.right + dx - previous[0];
      const cardTop = cardBox.top + dy - previous[1];
      card.style.translate = `${dx}px ${dy}px`;
      cardOffsets.set(card, [dx, dy]);
      if (!visible) continue;
      const [leader, outline, dot] = marker.children;
      const x = map.left - scene.left + point.x, y = map.top - scene.top + point.y;
      const left = x - point.width / 2, right = x + point.width / 2;
      const top = y - point.height / 2, bottom = y + point.height / 2;
      const corner = Math.min(7, point.width / 3, point.height / 3);
      outline.setAttribute('d', `M${left} ${top + corner}v-${corner}h${corner} M${right - corner} ${top}h${corner}v${corner}
        M${right} ${bottom - corner}v${corner}h-${corner} M${left + corner} ${bottom}h-${corner}v-${corner}`);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      const projectTrack = kind === 'projects';
      if (cardTop >= map.bottom - 64) {
        const rail = projectTrack ? scene.width - 6 : 8;
        const end = (projectTrack ? cardRight - 14 : cardLeft + 14) - scene.left;
        const endY = cardTop - scene.top + 10;
        leader.setAttribute('points', `${x},${y} ${rail},${y + 22} ${rail},${endY} ${end},${endY}`);
      } else {
        const end = (projectTrack ? cardLeft : cardRight) - scene.left;
        const endY = cardTop - scene.top + Math.min(cardBox.height * .5, 76);
        const elbow = end + (x - end) * .32;
        leader.setAttribute('points', `${x},${y} ${elbow},${endY} ${end},${endY}`);
      }
    }
  }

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
    requestAnimationFrame(() => { if (latestTrack) trackAtlas(latestTrack); });
  }

  function setRelated(open, focus = true, index = frameIndex) {
    const drawer = $('#related-drawer');
    if (!drawer) return;
    const trigger = $('[data-related-open]');
    const overview = $('.related-overview');
    $('#atlas-detail').classList.toggle('drawer-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    drawer.inert = !open;
    overview.inert = open;
    if (open) showRelatedFrame(index);
    else {
      finishTyping?.();
      $('#atlas-announcement').textContent = $('.atlas-front .atlas-context').textContent;
    }
    if (focus) (open ? $('[data-related-close]') : trigger).focus({preventScroll:true});
    if (!open && latestTrack) trackAtlas(latestTrack);
    scheduleTour();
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
    updateTourButton();
    scheduleTour();
  }
  function filterMarkets(filter) {
    for (const button of document.querySelectorAll('[data-market-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.marketFilter === filter));
    }
    for (const card of document.querySelectorAll('[data-market-regions]')) {
      card.hidden = filter !== 'all' && !card.dataset.marketRegions.split(' ').includes(filter);
    }
  }

  function selectPlace(id, animate = true, manual = true) {
    const roadmap = data[lang].roadmap;
    const group = atlasGroups.find(key => roadmap[key].some(place => place.id === id));
    if (!group || !globe) return;
    const places = roadmap[group];
    const place = places.find(item => item.id === id);
    atlasGroup = group;
    atlasSelection[group] = id;
    for (const step of document.querySelectorAll('[data-atlas-step]')) {
      step.disabled = tourPlaces.length < 2;
    }
    $('#atlas-intro').hidden = id !== 'abkhazia';
    for (const button of document.querySelectorAll('[data-atlas-group]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasGroup === group));
    }
    linked = group === 'practices' ? [] : window.IRI_RENDER.linkedProjects(data[lang].projects.items, id);
    frameIndex = 0;
    const detail = $('#atlas-detail');
    const restoreFocus = detail.contains(document.activeElement);
    latestTrack = null;
    for (const track of document.querySelectorAll('.atlas-tracking g')) track.setAttribute('visibility', 'hidden');
    detail.querySelectorAll('.atlas-track-card').forEach(card => atlasArrival.unobserve(card));
    detail.classList.remove('drawer-open');
    detail.innerHTML = window.IRI_RENDER.interactiveDetail(roadmap, group, place, linked, lang);
    if (restoreFocus && !manual) {
      const focus = detail.querySelector('[data-related-open]') || $('[data-atlas-group][aria-pressed="true"]');
      focus.focus({preventScroll:true});
    }
    if (manual) $('#atlas-announcement').textContent = place.market || place.name;
    typeAtlasFrame(detail.querySelector('.atlas-front'));
    detail.querySelectorAll('.atlas-track-card').forEach(card => atlasArrival.observe(card));
    $('#market-globe').setAttribute('aria-label', roadmap.globe.label + ' · ' + (place.city ? place.name + ' · ' + place.city : place.market || place.name));
    if (manual) {
      globe.select(id, {animate});
      scheduleTour();
    } else globe.follow(id);
  }

  function mountAtlas(restoring) {
    const roadmap = data[lang].roadmap;
    const stage = $('.atlas-stage');
    if (!window.IRI_GLOBE || !window.IRI_WORLD) return;
    const places = atlasGroups.flatMap(group => roadmap[group].map(place => ({
      ...window.IRI_GLOBE_PLACES[place.id], id: place.id, group, label: place.city || place.market || place.name
    })));
    stage.hidden = false;
    const canvas = $('#market-globe');
    globe = window.IRI_GLOBE.mount(canvas, {
      getPlaces: () => places, onPick: selectPlace, onTrack: trackAtlas, reducedMotion: reduce
    });
    if (!globe) { stage.hidden = true; return; }
    $('#roadmap').classList.add('atlas-ready');
    tourPlaces = places.slice().sort((a, b) => a.center[0] - b.center[0]).map(place => place.id);
    atlasView.observe(canvas);
    canvas.addEventListener('pointerdown', () => { draggingGlobe = true; stopTour(); });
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
    stopTour();
    atlasView.disconnect();
    atlasVisible = draggingGlobe = false;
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
    $('[data-action="cookie-settings"]').hidden = false;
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
    stopTour();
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
    scheduleTour();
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
      selectPlace(adjacentPlace(Number(el.dataset.atlasStep)));
      return;
    }
    if (globe && el.hasAttribute('data-atlas-reset')) {
      globe.select(atlasSelection[atlasGroup]);
      scheduleTour();
      return;
    }
    if (globe && el.hasAttribute('data-atlas-tour')) {
      tourPaused = !tourPaused;
      updateTourButton();
      scheduleTour();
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
    if (action==='cookie-settings') { stopTour(); window.IRI_CONSENT.open(lang); }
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
  window.addEventListener('hashchange', () => restoreFragment());
  window.addEventListener('pageshow', () => intro?.refresh());
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, () => {
      if (!draggingGlobe) return;
      draggingGlobe = false;
      scheduleTour();
    });
  }
  document.addEventListener('visibilitychange', scheduleTour);
  $('#cookie-dialog').addEventListener('close', scheduleTour);
  reduce.addEventListener('change', syncEffects);
  render();
  if (!location.hash || location.hash === '#top') scrollTo({top:0, behavior:'instant'});
  requestAnimationFrame(() => restoreFragment(true));
})();
