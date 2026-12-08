(() => {
  'use strict';
  const data = window.IRI_CONTENT;
  const root = document.getElementById('app');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = selector => document.querySelector(selector);
  let headerFrame = 0;
  let lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  let effects = true, intro = null, reveals = null, opened = null, opener = null, returnHash = '';
  let globe = null, atlasGroup = 'pilot';
  const atlasGroups = window.IRI_RENDER.atlasGroups;
  const atlasLink = '.atlas-project-link, .atlas-region-link, .atlas-more';
  const atlasSelection = {};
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
    const more = layout.querySelector('.atlas-more');
    layout.style.removeProperty('--atlas-card-rows');
    layout.style.removeProperty('--atlas-more-row');
    if (!cards.length) return;
    if (more) {
      more.style.removeProperty('translate');
      cardOffsets.delete(more);
    }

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
      const moreRow = singleColumn ? 5 + count : count ? 2 + rows : 2;
      if (more) layout.style.setProperty('--atlas-more-row', moreRow);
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
      const fits = [more, ...accepted, card].every(frame => !frame || frame.getBoundingClientRect().bottom - top <= limit);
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
      const target = focused.closest('[hidden]') ? more || layout.querySelector('.atlas-region-link') : focused;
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
        atlasRequest || opened || $('#cookie-dialog[open]') || document.activeElement?.closest(atlasLink)) return;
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

  function trackAtlas(tracking) {
    lastAtlasTrack = tracking;
    const {region, projects, center, radius, transition = 0} = tracking;
    const svg = $('.atlas-tracking');
    const scene = svg.getBoundingClientRect();
    if (!scene.width || !scene.height || !radius) return;
    const map = $('#market-globe').getBoundingClientRect();
    const viewBox = `0 0 ${scene.width} ${scene.height}`;
    if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
    const move = effects && !reduce.matches;
    const collapse = move ? Math.max(atlasCollapse, Math.min(1, (transition - .955) / .045)) : 0;
    const opening = move && framesEntered !== undefined ? Math.min(1, (performance.now() - framesEntered) / 440) : 1;
    const open = opening * (1 - collapse);
    setAtlasCollapse(collapse);

    for (const [kind, point, selector] of [
      ['region', region, '.atlas-region'], ['projects', projects, '.atlas-project-frame']
    ]) {
      const marker = svg.querySelector('.track-' + kind);
      const projectTrack = kind === 'projects';
      const cards = [...document.querySelectorAll('#atlas-detail ' + selector + ':not([hidden])')];
      const visible = cards.length && point?.depth > .04 && open > 0 &&
        point.x > 0 && point.x < map.width && point.y > 0 && point.y < map.height;
      marker.setAttribute('visibility', visible ? 'visible' : 'hidden');
      const more = projectTrack && $('#atlas-detail .atlas-more');
      if (more) cards.push(more);
      if (!cards.length || !point) continue;

      const compact = scene.width < 950;
      const dx = move ? (point.x - center.x) / radius * (compact ? 4 : 30) : 0;
      const dy = move ? (point.y - center.y) / radius * (compact ? 8 : 26) : 0;
      const boxes = cards.map(card => card.getBoundingClientRect());
      const x = map.left - scene.left + point.x, y = map.top - scene.top + point.y;
      const leaders = marker.querySelectorAll('polyline:not([hidden])');
      cards.forEach((card, index) => {
        const previous = cardOffsets.get(card) || [0, 0];
        const box = boxes[index];
        const baseLeft = box.left - previous[0], baseRight = box.right - previous[0];
        const shiftX = Math.max(12 - baseLeft, Math.min(dx, innerWidth - 12 - baseRight));
        const left = baseLeft + shiftX - scene.left;
        const right = baseRight + shiftX - scene.left;
        const top = box.top + dy - previous[1] - scene.top;
        card.style.translate = `${shiftX}px ${dy}px`;
        cardOffsets.set(card, [shiftX, dy]);
        if (!visible || card === more || !leaders[index]) return;
        const rightSide = projectTrack && (left + right) / 2 >= map.left + map.width / 2 - scene.left;
        const rail = rightSide ? scene.width - 8 : 8;
        const edge = rightSide ? left : right;
        const anchorY = top + Math.min(box.height * .5, 76);
        const points = scene.top + top >= map.bottom - 50
          ? [[rail, y + 22], [rail, top + 10], [rightSide ? right - 14 : left + 14, top + 10]]
          : [[edge + (x - edge) * .32, anchorY], [edge, anchorY]];
        leaders[index].setAttribute('points', [
          [x, y], ...points.map(([tx, ty]) => [x + (tx - x) * open, y + (ty - y) * open])
        ].map(pair => pair.join(',')).join(' '));
      });
      if (!visible) continue;
      const outline = marker.querySelector('path'), dot = marker.querySelector('circle');
      const width = point.width * open, height = point.height * open;
      const left = x - width / 2, right = x + width / 2;
      const top = y - height / 2, bottom = y + height / 2;
      const corner = Math.min(7, width / 3, height / 3);
      outline.setAttribute('d', `M${left} ${top + corner}v-${corner}h${corner} M${right - corner} ${top}h${corner}v${corner}
        M${right} ${bottom - corner}v${corner}h-${corner} M${left + corner} ${bottom}h-${corner}v-${corner}`);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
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
    for (const step of document.querySelectorAll('[data-atlas-step]')) {
      step.disabled = tourPlaces.length < 2;
    }
    for (const button of document.querySelectorAll('[data-atlas-group]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasGroup === group));
    }
    const linked = group === 'practices' ? [] : window.IRI_RENDER.linkedProjects(data[lang].projects.items, id);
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
    detail.innerHTML = window.IRI_RENDER.interactiveDetail(roadmap, group, place, linked, lang);
    detail.dataset.place = id;
    fitAtlasFrames();
    if (restoreFocus) $('[data-atlas-group][aria-pressed="true"]').focus({preventScroll:true});
    if (manual) $('#atlas-announcement').textContent = place.market || place.name;
    framesPending = true;
    revealAtlasFrames();
    $('#market-globe').setAttribute('aria-label', roadmap.globe.label + ' · ' + (place.city ? place.name + ' · ' + place.city : place.market || place.name));
    if (manual) {
      globe.select(id, {animate});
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
      getPlaces: () => places, onPick: selectPlace, onTrack: trackAtlas, reducedMotion: reduce
    });
    if (!globe) { stage.hidden = true; return; }
    $('#roadmap').classList.add('atlas-ready');
    tourPlaces = places.slice().sort((a, b) => a.center[0] - b.center[0]).map(place => place.id);
    atlasView.observe(canvas);
    canvas.addEventListener('pointerdown', () => { draggingGlobe = true; stopTour(); });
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
    $('.site-header').inert = true;
    document.documentElement.lang = lang;
    document.title = data[lang].meta.title;
    $('meta[name="description"]').content = data[lang].meta.description;
    mountAtlas(hadGlobe);
    $('[data-action="cookie-settings"]').hidden = false;
    syncEffects();
    intro = window.IRI_INTRO.mount($('#top'), {
      reducedMotion: reduce, effectsEnabled: () => effects
    });
    updateHeader();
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
    $('#project-routes').innerHTML = window.IRI_RENDER.projectRoutes(roadmap, project.routes, lang);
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
        intro?.goToPosters({behavior:'instant'});
        intro?.refresh();
      }
      const target = opener?.closest('.atlas-project-frame[hidden]') ? $('.atlas-more') || $('.atlas-region-link') :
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

  function updateHeader() {
    headerFrame = 0;
    const header = $('.site-header');
    const atlas = $('#roadmap');
    const anchor = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const inset = parseFloat(getComputedStyle(atlas).scrollMarginTop) || 0;
    header.inert = atlas.getBoundingClientRect().top > anchor + inset + 2;
  }

  function scheduleHeaderUpdate() {
    if (!headerFrame) headerFrame = requestAnimationFrame(updateHeader);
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
    if (el.getAttribute('href') === '#projects' && intro && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      if (location.hash !== '#projects') history.pushState(null, '', '#projects');
      intro.goToPosters({behavior:reduce.matches ? 'instant' : 'smooth'});
      return;
    }
    const hash = el.getAttribute('href');
    if (globe && el.matches('.atlas-front .atlas-region-link, .atlas-more') && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      const place = atlasSelection[atlasGroup];
      history.replaceState(null, '', atlasGroup === 'pilot' ? '#pilot' : (atlasGroup === 'markets' ? '#market-' : '#practice-') + place);
      return;
    }
    const destination = atlasLocation(hash);
    if (destination && (globe || el.dataset.projectMarket) && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      const sourceProject = data[lang].projects.items.find(project => project.id === opened)?.projectId || opened;
      if (opened && !(await transitionPoster(() => close(false, false)))) return;
      if (location.hash !== hash) history.pushState(null, '', hash);
      const behavior = reduce.matches ? 'instant' : 'smooth';
      if (globe) {
        if (!(await selectPlace(destination))) return;
        const related = el.dataset.projectMarket && document.getElementById('atlas-project-link-' + sourceProject);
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
    if (el.dataset.project) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0) return;
      event.preventDefault(); show(el.dataset.project,el); return;
    }
    const action=el.dataset.action;
    if (action==='cookie-settings') { stopTour(); window.IRI_CONSENT.open(lang); }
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
    if (opened && !(await transitionPoster(() => close(true, false)))) return;
    if (hash === '#projects') { intro?.goToPosters({behavior:'instant'}); return; }
    const destination = globe && atlasLocation(hash);
    if (destination) {
      if ((atlasSelection[atlasGroup] !== destination || atlasRequest) && !(await selectPlace(destination, !initial))) return;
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
    scheduleHeaderUpdate();
  });
  window.addEventListener('scroll', scheduleHeaderUpdate, {passive:true});
  window.addEventListener('resize', scheduleHeaderUpdate);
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
  $('#cookie-dialog').addEventListener('close', scheduleTour);
  reduce.addEventListener('change', () => {
    syncEffects();
    scheduleHeaderUpdate();
  });
  document.documentElement.classList.add('atlas-header-managed');
  render();
  if (!location.hash || location.hash === '#top') scrollTo({top:0, behavior:'instant'});
  requestAnimationFrame(() => restoreFragment(true));
})();
