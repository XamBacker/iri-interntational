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
  const atlasLink = '#atlas-detail a, .atlas-selector';
  const atlasSelection = {};
  // Only an explicit choice can prefill a partnership request. The tour is for browsing.
  const entry = new URL(location.href);
  let choice = ['#programme', '#partnership'].includes(entry.hash)
    ? {region:entry.searchParams.get('region'), project:entry.searchParams.get('project')} : null;
  function updateChoice(region, project) {
    const {roadmap, projects} = data[lang];
    const market = [...roadmap.pilot, ...roadmap.markets].find(place => place.id === region);
    const title = projects.items.find(item => item.id === project && item.routes.some(route => route.market === region));
    choice = market ? {region, project:title?.id} : null;
    $('.format-context').hidden = !choice;
    $('[data-format-context]').textContent = [market?.name, title?.title].filter(Boolean).join(' · ');
    function setSelection(url) {
      if (choice) url.searchParams.set('region', region);
      else url.searchParams.delete('region');
      if (title) url.searchParams.set('project', title.id);
      else url.searchParams.delete('project');
    }
    for (const link of root.querySelectorAll('a[data-format], .header-cta, #end-request')) {
      const url = new URL(link.href);
      setSelection(url);
      link.href = 'partnership.html' + url.search;
    }
    // A return link from the form or a region can carry a previous selection.
    const current = new URL(location.href);
    if (current.searchParams.has('region') || current.searchParams.has('project')) {
      setSelection(current);
      if (current.href !== location.href) history.replaceState(history.state, '', current);
    }
  }

  function clearChoice() {
    const refresh = choice?.project && choice.region === atlasSelection[atlasGroup];
    updateChoice();
    if (history.state?.projectId) history.replaceState(null, '', location.href);
    if (refresh) selectPlace(atlasSelection[atlasGroup], false);
  }

  function choosePlace(id) {
    pauseTour();
    const {pilot, markets} = data[lang].roadmap;
    const hash = pilot.some(place => place.id === id) ? '#pilot'
      : (markets.some(place => place.id === id) ? '#market-' : '#practice-') + id;
    if (location.hash !== hash) history.pushState(null, '', hash);
    updateChoice(id, choice?.region === id ? choice.project : null);
    selectPlace(id);
  }
  const maxAtlasProjects = 4;
  const tourDuration = 12000;
  const cardOffsets = new WeakMap();
  const motionEnabled = () => effects && !reduce.matches && !document.hidden;
  let tourPlaces = [], tourPaused = false, atlasVisible = false, draggingGlobe = false;
  let framesEntered, framesPending, finishTyping, lastAtlasTrack, atlasFitFrame;
  let atlasRequest, atlasFold, atlasCollapse = 0;
  let posterRequest, posterFold, posterOpening, finishPosterTyping;
  const atlasView = new IntersectionObserver(([entry]) => {
    atlasVisible = entry.intersectionRatio >= .2;
    if (!atlasVisible) atlasFold?.finish();
    revealAtlasFrames();
    scheduleTour();
  }, {threshold: .2});

  function revealAtlasFrames() {
    if (!atlasVisible || !framesPending) return;
    framesPending = false;
    if (!effects || reduce.matches) return;
    framesEntered = performance.now();
    const cards = document.querySelectorAll('#atlas-detail .atlas-track-card:not([hidden])');
    cards.forEach(card => card.classList.add('atlas-arriving'));
    finishTyping = window.IRI_REVEALS.typeFrames(cards);
  }

  function stopTour() {
    globe?.stop();
  }

  function setAtlasCollapse(value) {
    const style = $('.atlas-layout').style;
    const fold = value ? value.toFixed(3) : '';
    if (style.getPropertyValue('--atlas-collapse') !== fold) style.setProperty('--atlas-collapse', fold);
  }

  function foldAtlasFrames() {
    const start = performance.now();
    let frame, complete;
    const done = new Promise(resolve => {
      complete = resolve;
      function draw(now) {
        const progress = Math.min(1, (now - start) / 220);
        atlasCollapse = progress * progress;
        if (lastAtlasTrack) trackAtlas(lastAtlasTrack);
        else setAtlasCollapse(atlasCollapse);
        if (progress === 1) resolve();
        else frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
    });
    return {
      done,
      finish() {
        cancelAnimationFrame(frame);
        complete();
      }
    };
  }

  function fitAtlasFrames() {
    const layout = $('.atlas-layout');
    const cards = [...layout.querySelectorAll('.atlas-project-frame')];
    layout.style.removeProperty('--atlas-card-rows');
    if (!cards.length) return;

    const singleColumn = Number(getComputedStyle(layout).getPropertyValue('--atlas-single-column')) === 1;
    const section = $('#roadmap');
    const layoutBox = layout.getBoundingClientRect();
    const viewportHeight = Math.min(innerHeight, window.visualViewport?.height || innerHeight);
    const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const scrollMargin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
    const header = $('.site-header');
    const headerHeight = ['sticky', 'fixed'].includes(getComputedStyle(header).position)
      ? header.getBoundingClientRect().height : 0;
    const layoutInset = layoutBox.top - section.getBoundingClientRect().top;
    // Measure the atlas from its scroll anchor, even before the visitor reaches it.
    const trackingRoom = layoutBox.width < 950 ? 8 : 26;
    const limit = viewportHeight - Math.max(headerHeight, scrollPadding + scrollMargin) - layoutInset - trackingRoom;
    const focused = document.activeElement;
    const accepted = [];

    function placeRows(count) {
      const rows = singleColumn ? count : 1 + Math.floor(count / 2);
      layout.style.setProperty('--atlas-card-rows', rows);
      return rows;
    }

    for (const card of cards) {
      card.hidden = true;
      delete card.dataset.atlasSlot;
      card.style.removeProperty('translate');
      cardOffsets.delete(card);
    }
    for (const card of cards) {
      if (accepted.length === maxAtlasProjects) break;
      const slot = accepted.length + 1;
      const rows = placeRows(slot);
      card.dataset.atlasSlot = String(slot);
      card.style.setProperty('--slot-row', (singleColumn ? 4 : 1) + rows);
      card.style.setProperty('--slot-column', slot % 2 ? 3 : 1);
      card.hidden = false;
      const top = layout.getBoundingClientRect().top;
      const fits = [...accepted, card].every(frame => frame.getBoundingClientRect().bottom - top <= limit);
      if (fits) {
        accepted.push(card);
      } else {
        card.hidden = true;
        delete card.dataset.atlasSlot;
      }
    }
    placeRows(accepted.length);
    const visibleIds = new Set(accepted.map(card => card.querySelector('[data-project]').dataset.project));
    for (const line of layout.querySelectorAll('.track-project-lines polyline')) {
      line.toggleAttribute('hidden', !visibleIds.has(line.dataset.project));
    }
    if (focused?.closest('.atlas-project-frame')) {
      const target = focused.closest('[hidden]') ? layout.querySelector('.region-projects-link') : focused;
      target.focus({preventScroll:true});
    }
  }

  function scheduleAtlasFit() {
    if (atlasFitFrame) return;
    atlasFitFrame = requestAnimationFrame(() => {
      atlasFitFrame = null;
      if (!globe) return;
      fitAtlasFrames();
      if (lastAtlasTrack) trackAtlas(lastAtlasTrack);
    });
  }

  function adjacentPlace(direction) {
    const index = tourPlaces.indexOf(atlasRequest?.id || atlasSelection[atlasGroup]);
    return tourPlaces[(index + direction + tourPlaces.length) % tourPlaces.length];
  }

  function scheduleTour() {
    stopTour();
    if (!globe || !atlasVisible || tourPaused || draggingGlobe || document.hidden || !effects || reduce.matches ||
        atlasRequest || opened || document.activeElement?.closest(atlasLink)) return;
    globe.travel(adjacentPlace(1), {
      duration: tourDuration,
      onArrival(id) {
        selectPlace(id, false, false);
        scheduleTour();
      }
    });
  }

  function pauseTour() {
    tourPaused = true;
    stopTour();
    updateTourButton();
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

  function trackAtlas(tracking) {
    lastAtlasTrack = tracking;
    const {city, center, radius, transition, stacked} = tracking;
    const svg = $('.atlas-tracking');
    const scene = svg.getBoundingClientRect();
    if (!scene.width || !scene.height || !radius) return;
    const map = $('#market-globe').getBoundingClientRect();
    const viewBox = `0 0 ${scene.width} ${scene.height}`;
    if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
    const move = effects && !reduce.matches;
    const collapse = move ? Math.max(atlasCollapse, Math.min(1, (transition - .955) / .045)) : 0;
    setAtlasCollapse(collapse);

    // Keep every leader attached to both ends, including during a fold. A
    // single vertical leader on narrow screens avoids crossing the controls.
    const drift = move && !stacked && city ? city.opacity / radius : 0;
    const dx = drift ? (city.x - center.x) * drift * 6 : 0;
    const dy = drift ? (city.y - center.y) * drift * 9 : 0;
    for (const [kind, selector] of [['region', '.atlas-region'], ['projects', '.atlas-project-frame']]) {
      const group = svg.querySelector('.track-' + kind);
      const cards = [...document.querySelectorAll('#atlas-detail ' + selector + ':not([hidden])')];
      const visible = city && cards.length && collapse < 1 && (!stacked || kind === 'region');
      if (visible && move && group.getAttribute('visibility') === 'hidden' && framesEntered !== undefined) {
        const remaining = framesEntered + 440 - performance.now();
        if (remaining > 0) group.animate?.([{opacity:0}, {}], {duration: remaining, easing:'ease-out'});
      }
      group.setAttribute('visibility', visible ? 'visible' : 'hidden');
      group.setAttribute('opacity', visible ? city.opacity * (1 - collapse) : 0);
      const boxes = cards.map(card => card.getBoundingClientRect());
      const leaders = group.querySelectorAll('polyline:not([hidden])');
      cards.forEach((card, index) => {
        const [prevX, prevY] = cardOffsets.get(card) || [0, 0];
        const box = boxes[index];
        card.style.translate = `${dx}px ${dy}px`;
        cardOffsets.set(card, [dx, dy]);
        if (!visible || !leaders[index]) return;
        const top = box.top - scene.top + dy - prevY;
        const x = map.left - scene.left + city.x, y = map.top - scene.top + city.y;
        if (stacked) {
          leaders[index].setAttribute('points', `${x},${y + city.height / 2} ${x},${top}`);
          return;
        }
        const rightSide = box.left + box.width / 2 > map.left + center.x;
        const start = x + (rightSide ? .5 : -.5) * city.width;
        const edge = (rightSide ? box.left : box.right) - scene.left + dx - prevX;
        // The middle 46% is reserved for the cities. Keep vertical segments
        // in the gutter, so a long route cannot put Moscow under a card line.
        const side = rightSide ? 1 : -1;
        const boundary = map.left - scene.left + center.x + side * map.width * .23;
        const rail = (edge + boundary) / 2;
        const anchor = top + Math.min(box.height * .5, 76);
        const turn = Math.min(7, Math.abs(y - anchor) / 2, Math.abs(start - rail), Math.abs(edge - rail));
        const rise = Math.sign(anchor - y) * turn;
        leaders[index].setAttribute('points', [
          [start, y], [rail - side * turn, y], [rail, y + rise],
          [rail, anchor - rise], [rail + side * turn, anchor], [edge, anchor]
        ].map(pair => pair.join(',')).join(' '));
      });
    }
  }

  function syncEffects() {
    const enabled = effects;
    document.body.classList.toggle('quiet', !enabled);
    document.body.classList.toggle('reduce-motion', reduce.matches);
    const button = $('[data-action="effects"]');
    button.setAttribute('aria-pressed', String(enabled));
    intro?.refresh();
    reveals?.refresh();
    if (!enabled || reduce.matches) settleMotion();
    updateTourButton();
    scheduleTour();
  }
  async function selectPlace(id, animate = true, manual = true) {
    const roadmap = data[lang].roadmap;
    const group = atlasGroups.find(key => roadmap[key].some(place => place.id === id));
    if (!group || !globe) return false;
    const places = roadmap[group];
    const place = places.find(item => item.id === id);
    const detail = $('#atlas-detail');
    const request = {id};
    atlasRequest = request;
    if (manual && animate && atlasVisible && motionEnabled() && detail.dataset.place && detail.dataset.place !== id) {
      stopTour();
      finishTyping?.();
      atlasFold ??= foldAtlasFrames();
      await atlasFold.done;
      if (atlasRequest !== request) return false;
    }
    atlasRequest = null;
    atlasFold?.finish();
    atlasFold = null;
    atlasCollapse = 0;
    atlasGroup = group;
    atlasSelection[group] = id;
    $('[data-destination]').value = id;
    for (const step of document.querySelectorAll('[data-atlas-step]')) {
      step.disabled = tourPlaces.length < 2;
    }
    for (const button of document.querySelectorAll('[data-atlas-group]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasGroup === group));
    }
    const linked = group === 'practices' ? [] : window.IRI_RENDER.linkedProjects(data[lang].projects.items, id);
    const selected = choice?.region === id && linked.find(item => item.id === choice.project);
    if (selected) linked.unshift(...linked.splice(linked.indexOf(selected), 1));
    const restoreFocus = detail.contains(document.activeElement);
    finishTyping?.();
    framesEntered = undefined;
    lastAtlasTrack = null;
    setAtlasCollapse(0);
    for (const track of document.querySelectorAll('.atlas-tracking > g')) track.setAttribute('visibility', 'hidden');
    const projectLines = linked.map(project => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.dataset.project = project.id;
      return line;
    });
    $('.track-project-lines').replaceChildren(...projectLines);
    detail.innerHTML = window.IRI_RENDER.interactiveDetail(roadmap, group, place, linked, lang, selected);
    detail.dataset.place = id;
    fitAtlasFrames();
    if (restoreFocus) $('[data-atlas-group][aria-pressed="true"]').focus({preventScroll:true});
    if (manual) $('#atlas-announcement').textContent = place.market || place.name;
    framesPending = true;
    revealAtlasFrames();
    $('#market-globe').setAttribute('aria-label',
      [roadmap.globe.label, place.market || place.name, window.IRI_GLOBE.routeLabel(id, lang)].join(' · '));
    if (manual) {
      globe.select(id, {animate:animate && effects});
      scheduleTour();
    } else globe.follow(id);
    return true;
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
      getPlaces: () => places, onPick: choosePlace, onTrack: trackAtlas, reducedMotion: reduce
    });
    if (!globe) { stage.hidden = true; return; }
    $('#roadmap').classList.add('atlas-ready');
    tourPlaces = places.slice().sort((a, b) => a.center[0] - b.center[0]).map(place => place.id);
    atlasView.observe(canvas);
    canvas.addEventListener('pointerdown', () => { draggingGlobe = true; pauseTour(); });
    $('[data-destination]').addEventListener('change', event => choosePlace(event.target.value));
    selectPlace(atlasSelection[atlasGroup] || roadmap[atlasGroup][0].id, !restoring);
  }

  function render(replace = true) {
    const hadGlobe = Boolean(globe);
    stopTour();
    atlasRequest = null;
    atlasFold?.finish();
    atlasFold = null;
    atlasCollapse = 0;
    atlasView.disconnect();
    atlasVisible = draggingGlobe = false;
    globe?.destroy();
    globe = null;
    lastAtlasTrack = null;
    intro?.destroy();
    reveals?.destroy();
    intro = reveals = null;
    if (opened) close(false, false);
    if (replace) root.innerHTML = window.IRI_RENDER.page(lang);
    document.documentElement.lang = lang;
    document.title = data[lang].meta.title;
    $('meta[name="description"]').content = data[lang].meta.description;
    updateChoice(choice?.region, choice?.project);
    mountAtlas(hadGlobe);
    syncEffects();
    intro = window.IRI_INTRO.mount($('#top'), {
      reducedMotion: reduce, effectsEnabled: () => effects, lang, autoplay: !hadGlobe
    });
    scheduleAtlasFit();
    reveals = window.IRI_REVEALS.mount(root, {reducedMotion: reduce, effectsEnabled: () => effects});
    const dialog = $('#poster-dialog');
    dialog.addEventListener('cancel', event => { event.preventDefault(); transitionPoster(close); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) transitionPoster(close);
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
      else if (trigger?.closest('.intro-posters')) returnHash = '#projects';
      else if (trigger?.closest('#programme')) returnHash = '#programme';
      else if (trigger?.closest('#site-map')) returnHash = '#site-map';
      else returnHash = location.hash.startsWith('#project-') || location.hash === '#portfolio' ? '#projects' : location.hash || '#projects';
    }
    opened = id;
    stopTour();
    finishPosterTyping?.();
    $('#dialog-title').textContent = project.title;
    const image = $('#full-poster');
    image.src = p.image;
    image.alt = p.title;
    $('#full-poster-link').href = p.image;
    const preferred = opener?.closest('[data-projects-market]')?.dataset.projectsMarket || choice?.region;
    $('#project-routes').innerHTML = window.IRI_RENDER.projectRoutes(roadmap, project, lang, null, preferred);
    $('#poster-count').textContent = (index + 1) + ' / ' + list.length;
    const dialog = $('#poster-dialog');
    if (!dialog.open) { dialog.showModal(); document.body.style.overflow='hidden'; }
    dialog.scrollTop = 0;
    if (motionEnabled()) {
      posterOpening?.cancel();
      posterOpening = window.IRI_REVEALS.openFrame(dialog.querySelector('.project-layout'));
      finishPosterTyping = window.IRI_REVEALS.typeFrames([dialog]);
    }
    if (changeURL && location.hash !== '#project-'+id) {
      const url = new URL(location.href); url.hash = 'project-'+id; history.pushState(null,'',url);
    }
  }

  async function transitionPoster(apply, id = null) {
    const dialog = $('#poster-dialog');
    const request = {id};
    posterRequest = request;
    if (dialog?.open && motionEnabled()) {
      finishPosterTyping?.();
      if (!posterFold) {
        posterFold = window.IRI_REVEALS.foldFrame(dialog.querySelector('.project-layout'));
        posterOpening?.cancel();
      }
      await posterFold.finished.catch(() => {});
      if (posterRequest !== request) return false;
    }
    posterRequest = null;
    posterFold?.cancel();
    posterFold = null;
    apply();
    return true;
  }

  function settleMotion() {
    finishTyping?.();
    finishPosterTyping?.();
    atlasFold?.finish();
    posterOpening?.cancel();
    posterFold?.finish();
  }

  function close(restore=true, rewriteURL=true) {
    finishPosterTyping?.();
    posterRequest = null;
    posterOpening?.cancel();
    posterFold?.cancel();
    posterOpening = posterFold = null;
    const posterId = opened;
    $('#poster-dialog')?.close(); document.body.style.overflow=''; opened=null;
    if (rewriteURL && location.hash.startsWith('#project-')) {
      const url = new URL(location.href); url.hash=returnHash; history.replaceState(null,'',url);
    }
    if (restore) {
      if (returnHash === '#projects' && (!opener || opener.closest('[inert]') || !opener.getClientRects().length)) {
        intro?.goToPosters();
        intro?.refresh();
      }
      const target = opener?.closest('.atlas-project-frame[hidden]') ? $('.region-projects-link') || $('.atlas-region-link') :
        opener?.isConnected ? opener : document.getElementById('scene-' + posterId) || $('#projects');
      target?.focus({preventScroll:true});
    }
    opener=null; intro?.refresh();
    scheduleTour();
  }
  function adjacent(direction) {
    if (posterRequest && !posterRequest.id) return;
    const items = data[lang].projects.items;
    const current = posterRequest?.id || opened;
    const id = items.find(item => item.id === current)?.projectId || current;
    const list = window.IRI_RENDER.projectList(items);
    const index = list.findIndex(item => item.id === id);
    const next = list[(index+direction+list.length)%list.length].id;
    transitionPoster(() => {
      show(next, null, false);
      history.replaceState(null, '', '#project-' + next);
    }, next);
  }

  function openFragment(hash) {
    const target = document.getElementById(hash.slice(1));
    for (let branch = target?.closest('details'); branch; branch = branch.parentElement.closest('details')) {
      branch.open = true;
    }
    return target;
  }

  document.addEventListener('click', async event => {
    const el=event.target.closest('a,button'); if (!el) return;
    if (el.hasAttribute('data-clear-selection')) {
      clearChoice();
      $('[data-format]').focus({preventScroll:true});
      return;
    }
    if (el.getAttribute('href') === '#top' && intro && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      if (location.hash !== '#top') history.pushState(null, '', '#top');
      intro.restart();
      return;
    }
    if (el.getAttribute('href') === '#projects' && intro && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      if (location.hash !== '#projects') history.pushState(null, '', '#projects');
      intro.goToPosters({focus:true, random:el.hasAttribute('data-map-random')});
      return;
    }
    const hash = el.getAttribute('href');
    if (globe && el.matches('.atlas-front .atlas-region-link, .atlas-front .region-projects-link') && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      const place = atlasSelection[atlasGroup];
      history.replaceState({projectId:choice?.region === place ? choice.project : null}, '', atlasGroup === 'pilot' ? '#pilot' : (atlasGroup === 'markets' ? '#market-' : '#practice-') + place);
      return;
    }
    const destination = atlasLocation(hash);
    if (destination && (globe || el.dataset.projectMarket) && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      const sourceProject = data[lang].projects.items.find(project => project.id === opened)?.projectId || opened;
      if (opened && !(await transitionPoster(() => close(false, false)))) return;
      const projectId = el.dataset.projectMarket ? sourceProject : null;
      if (location.hash !== hash) history.pushState({projectId}, '', hash);
      const overview = hash === '#roadmap' || el.closest('.intro-copy');
      updateChoice(overview ? null : destination, projectId);
      const behavior = reduce.matches || !effects ? 'instant' : 'smooth';
      if (globe) {
        pauseTour();
        if (!(await selectPlace(destination))) return;
        const related = projectId && document.getElementById('atlas-project-link-' + sourceProject);
        const target = related && !related.closest('[hidden]') ? related : $('.atlas-region-link');
        target.focus({preventScroll:true});
        $('#roadmap').scrollIntoView({behavior, block:'start'});
      } else {
        const target = openFragment(hash);
        if (!target) return;
        target.tabIndex = -1;
        target.focus({preventScroll:true});
        target.scrollIntoView({behavior});
      }
      return;
    }
    if (el.dataset.lang) {
      if (el.dataset.lang === lang) return;
      const savedY=scrollY, id=opened, openerId=opener?.id, savedReturn=returnHash;
      const pilotListOpen = $('.programme-projects').open;
      const section = [...root.querySelectorAll('#roadmap, #programme, #partnership, #transmission')].reverse()
        .find(node => node.getBoundingClientRect().top <= $('.site-header').offsetHeight + 1);
      const offset = section?.getBoundingClientRect().top;
      const camera = intro?.mapState();
      lang=el.dataset.lang;
      const url=new URL(location.href); url.searchParams.set('lang',lang); history.replaceState(history.state,'',url);
      render();
      $('.programme-projects').open = pilotListOpen;
      if (id) { show(id,document.getElementById(openerId),false); returnHash=savedReturn; }
      else requestAnimationFrame(() => {
        const nextY = section ? scrollY + document.getElementById(section.id).getBoundingClientRect().top - offset : savedY;
        scrollTo({top: nextY, behavior: 'instant'});
        if (camera) intro.restoreMap(camera);
        $(`[data-lang="${lang}"]`).focus({preventScroll: true});
      });
      return;
    }
    if (globe && el.dataset.atlasGroup) {
      const group = el.dataset.atlasGroup;
      choosePlace(atlasSelection[group] || data[lang].roadmap[group][0].id);
      return;
    }
    if (globe && el.dataset.atlasStep) {
      choosePlace(adjacentPlace(Number(el.dataset.atlasStep)));
      return;
    }
    if (globe && el.hasAttribute('data-atlas-reset')) {
      pauseTour();
      globe.select(atlasSelection[atlasGroup], {animate:effects});
      scheduleTour();
      return;
    }
    if (globe && el.hasAttribute('data-atlas-tour')) {
      tourPaused = !tourPaused;
      updateTourButton();
      scheduleTour();
      return;
    }
    if (el.dataset.project) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0) return;
      event.preventDefault(); show(el.dataset.project,el); return;
    }
    const action=el.dataset.action;
    if (action==='effects') { effects=!effects; syncEffects(); }
    if (action==='close') transitionPoster(close);
    if (action==='previous') adjacent(-1);
    if (action==='next') adjacent(1);
  });
  document.addEventListener('keydown', event => {
    if (opened && ['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); adjacent(event.key==='ArrowRight'?1:-1); }
  });
  function atlasLocation(hash) {
    const roadmap = data[lang].roadmap;
    if (hash === '#pilot' || hash === '#roadmap') return roadmap.pilot[0].id;
    if (hash === '#markets') return atlasSelection.markets || roadmap.markets[0].id;
    if (hash === '#practices') return atlasSelection.practices || roadmap.practices[0].id;
    if (hash?.startsWith('#market-')) return roadmap.markets.find(place => '#market-' + place.id === hash)?.id;
    if (hash?.startsWith('#practice-')) return roadmap.practices.find(place => '#practice-' + place.id === hash)?.id;
    return null;
  }
  async function restoreFragment(initial = false) {
    let hash = location.hash;
    if (hash === '#portfolio') {
      const url = new URL(location.href);
      url.hash = 'projects';
      history.replaceState(null, '', url);
      hash = '#projects';
    }
    if (hash.startsWith('#project-')) {
      const id = hash.slice(9);
      if (id !== opened || posterRequest) transitionPoster(() => show(id, null, false), id);
      return;
    }
    const returningToMap = opened && returnHash === '#projects' && intro?.mapState();
    if (opened && !(await transitionPoster(() => close(true, false)))) return;
    if (hash === '#projects') {
      if (!returningToMap) intro?.goToPosters();
      return;
    }
    if (hash === '#top') { intro?.restart(); return; }
    const destination = globe && atlasLocation(hash);
    if (destination) {
      pauseTour();
      const prev = choice?.project;
      updateChoice(hash === '#roadmap' ? null : destination, history.state?.projectId);
      if ((atlasSelection[atlasGroup] !== destination || prev !== choice?.project || atlasRequest) && !(await selectPlace(destination, !initial))) return;
      $('#roadmap').scrollIntoView({behavior:'instant'});
      return;
    }
    if (!hash) return;
    const target = openFragment(hash);
    if (initial || target?.closest('details')) target?.scrollIntoView({behavior:'instant'});
  }
  window.addEventListener('hashchange', () => restoreFragment());
  window.addEventListener('pageshow', () => {
    intro?.refresh();
  });
  window.addEventListener('resize', scheduleAtlasFit);
  window.visualViewport?.addEventListener('resize', scheduleAtlasFit);
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, () => {
      if (!draggingGlobe) return;
      draggingGlobe = false;
      scheduleTour();
    });
  }
  root.addEventListener('focusin', event => { if (event.target.closest(atlasLink)) stopTour(); });
  root.addEventListener('focusout', event => {
    if (event.target.closest(atlasLink) && !event.relatedTarget?.closest(atlasLink)) {
      queueMicrotask(scheduleTour);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) settleMotion();
    scheduleTour();
  });
  reduce.addEventListener('change', () => {
    syncEffects();
  });
  render(lang !== 'ru');
  if (!location.hash || location.hash === '#top') scrollTo({top:0, behavior:'instant'});
  if ((!location.hash || location.hash === '#projects') && new URL(location.href).searchParams.get('q') === 'random') {
    history.replaceState(null, '', '#projects');
    requestAnimationFrame(() => intro.goToPosters({random:true}));
  } else if (location.hash && location.hash !== '#top') requestAnimationFrame(() => restoreFragment(true));
})();
