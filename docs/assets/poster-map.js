/* A bounded camera over the same 26 links used by the opening shot. */
(() => {
  'use strict';
  const {clamp, ease, mix} = window.IRI_GEOMETRY;
  const minZoom = .75, maxZoom = 8;
  const overview = () => ({scale:1, x:0, y:0});

  function bounded(view, scale, x, y) {
    // At the edge allow a full poster to be centred, but never lose the map.
    const axis = (value, size) => clamp(value, size * (.5 - scale), size * .5);
    return {scale, x:axis(x, view.width), y:axis(y, view.height)};
  }
  function zoomAt(view, pose, factor, point, to = point) {
    const scale = clamp(pose.scale * factor, minZoom, maxZoom);
    const ratio = scale / pose.scale;
    return bounded(view, scale, to.x - (point.x - pose.x) * ratio, to.y - (point.y - pose.y) * ratio);
  }
  function frameTile(view, tile) {
    const scale = clamp(.8 * Math.min(view.width / tile.width, view.height / tile.height), 1, maxZoom);
    return bounded(view, scale, view.width/2 - (tile.x + tile.width/2) * scale,
      view.height/2 - (tile.y + tile.height/2) * scale);
  }

  function mount(section, {lang, motion, next}) {
    const ru = lang === 'ru';
    const viewport = section.querySelector('.poster-window');
    const field = viewport.querySelector('#projects');
    const links = [...field.querySelectorAll('.scene-poster')];
    const titles = window.IRI_CONTENT[lang].projects.items
      .map((item, index) => ({...item, index})).filter(item => !item.projectId)
      .sort((a,b) => a.title.localeCompare(b.title, lang));
    const tools = section.querySelector('.poster-tools');
    const control = key => tools.querySelector('[data-map="' + key + '"]');
    const scaleText = tools.querySelector('[data-map-scale]');
    const guide = tools.querySelector('.poster-guide');
    const status = tools.querySelector('[data-map-status]');
    const panel = tools.querySelector('#poster-search');
    const input = panel.querySelector('input');
    const results = panel.querySelector('ul');
    const empty = panel.querySelector('[data-map-empty]');
    const open = control('open');
    const nextButton = control('next');
    const nextLabel = nextButton.title;
    const events = new AbortController();
    const on = (el, type, listener, options = {}) => el.addEventListener(type, listener, {...options, signal:events.signal});
    const fingers = new Map();
    const center = () => ({x:view.width/2, y:view.height/2});
    let view, pose = overview(), selected = -1, lastRandom = -1, animation = 0;
    let visible = false, armed = false, dragging = false, ignoreClickUntil = 0;

    function arm(value) {
      armed = value;
      viewport.classList.toggle('map-armed', armed);
      guide.textContent = armed
        ? (ru ? 'Тяните для обзора · Колесо для масштаба' : 'Drag to move · Scroll to zoom')
        : (ru ? 'Выберите постер или измените масштаб' : 'Select a poster or zoom in');
    }
    function select(index) {
      if (index === selected) return;
      links[selected]?.classList.remove('poster-target');
      selected = index;
      open.hidden = index < 0;
      if (index < 0) { status.textContent = ''; return; }
      const link = links[index];
      link.classList.add('poster-target');
      open.firstElementChild.textContent = link.title;
      open.setAttribute('aria-label', (ru ? 'Открыть проект «' : 'Open project “') + link.title + (ru ? '»' : '”'));
      status.textContent = link.title;
    }
    function paint(camera) {
      pose = camera;
      const {x,y,scale} = pose;
      field.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
      field.style.setProperty('--map-unit', 1 / scale + 'px');
      const value = Math.round(scale * 100) + '%';
      if (scaleText.textContent !== value) scaleText.textContent = value;
      control('out').disabled = scale <= minZoom;
      control('in').disabled = scale >= maxZoom;
      viewport.classList.toggle('map-zoomed', scale > 1.001);
      // Decode full-size covers only as their part of the map comes into view.
      if (scale > 1.05) view.tiles.forEach((tile, index) => {
        if ((tile.x+tile.width)*scale+x < 0 || tile.x*scale+x > view.width ||
            (tile.y+tile.height)*scale+y < 0 || tile.y*scale+y > view.height) return;
        const img = links[index].firstElementChild;
        if (!img.srcset && tile.width * scale * (window.devicePixelRatio || 1) > img.naturalWidth) img.srcset = img.dataset.full;
      });
    }
    function stop() { cancelAnimationFrame(animation); animation = 0; }
    function travel(to, duration = 300) {
      stop();
      if (!motion()) { paint(to); return; }
      // Move the optical centre in map coordinates. Wider jumps pull back
      // midway so the reader can see the path between the two covers.
      const source = pose, mid = center(), start = performance.now();
      const cx = p => (mid.x - p.x) / p.scale;
      const cy = p => (mid.y - p.y) / p.scale;
      const span = Math.hypot((cx(source)-cx(to))/view.width, (cy(source)-cy(to))/view.height);
      const dip = Math.min(1.05, span * .9, Math.log(Math.min(source.scale, to.scale) / minZoom));
      function tick(now) {
        const t = ease(clamp((now-start)/duration));
        if (t >= 1) { animation = 0; paint(to); return; }
        const scale = Math.exp(mix(Math.log(source.scale), Math.log(to.scale), t) - dip * Math.sin(Math.PI * t) ** 2);
        paint(bounded(view, scale, mid.x - mix(cx(source),cx(to),t)*scale, mid.y - mix(cy(source),cy(to),t)*scale));
        animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    }
    function adjust(camera) {
      stop();
      arm(true);
      select(-1);
      paint(camera);
    }
    function fit() {
      arm(false);
      select(-1);
      travel(overview());
    }
    function visit(index) {
      arm(true);
      select(index);
      travel(frameTile(view, view.tiles[index]), 680);
    }
    function random() {
      const available = titles.filter(p => p.index !== lastRandom && p.index !== selected);
      const choice = available[Math.floor(Math.random() * available.length)];
      lastRandom = choice.index;
      visit(choice.index);
    }

    function filter() {
      const normal = text => text.toLocaleLowerCase(lang).replaceAll('ё', 'е').trim();
      const q = normal(input.value);
      results.replaceChildren();
      for (const {title,index} of titles) {
        if (!normal(title).includes(q)) continue;
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.tile = index;
        button.textContent = title;
        row.append(button);
        results.append(row);
      }
      empty.hidden = Boolean(results.children.length);
      results.scrollTop = 0;
    }
    function search(show, restore = false) {
      panel.hidden = !show;
      control('search').setAttribute('aria-expanded', String(show));
      if (show) {
        input.value = '';
        filter();
        input.focus({preventScroll:true});
      } else if (restore) control('search').focus({preventScroll:true});
    }
    on(input, 'input', filter);
    on(panel, 'keydown', event => {
      const first = results.querySelector('button');
      if (event.key === 'Enter' && event.target === input) {
        event.preventDefault();
        first?.click();
      }
      if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const row = event.target.closest('li');
      const dest = event.key === 'ArrowDown' ? (row ? row.nextElementSibling?.firstChild : first)
        : (row ? row.previousElementSibling?.firstChild : results.lastElementChild?.firstChild);
      (dest || input).focus();
    });
    function outside(event) {
      if (!panel.hidden && !panel.contains(event.target) && !control('search').contains(event.target)) search(false);
    }
    on(document, 'pointerdown', outside, {capture:true});
    on(document, 'focusin', outside);
    on(tools, 'click', event => {
      const button = event.target.closest('button');
      if (!button || !visible) return;
      if (button.hasAttribute('data-tile')) {
        search(false);
        visit(Number(button.dataset.tile));
        open.focus({preventScroll:true});
        return;
      }
      switch (button.dataset.map) {
        case 'search': search(panel.hidden, true); break;
        case 'close': search(false, true); break;
        case 'random': random(); break;
        case 'home': fit(); break;
        case 'in': case 'out':
          adjust(zoomAt(view, pose, button.dataset.map === 'in' ? 1.4 : 1/1.4, center())); break;
        case 'open': if (selected >= 0) links[selected].click(); break;
        case 'next': next(); break;
      }
    });

    function point(event) {
      const box = viewport.getBoundingClientRect();
      return {x:event.clientX - box.left, y:event.clientY - box.top};
    }
    on(viewport, 'wheel', event => {
      if (!visible || !panel.hidden || (!armed && !event.ctrlKey) || !event.deltaY) return;
      // At the widest view, another outward scroll continues down the page.
      if (!event.ctrlKey && pose.scale <= minZoom && event.deltaY > 0) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? view.height : 1;
      const factor = Math.exp(-clamp(event.deltaY * unit * (event.ctrlKey ? .012 : .0025), -.55, .55));
      adjust(zoomAt(view, pose, factor, point(event)));
    }, {passive:false});
    on(viewport, 'dragstart', event => { if (visible) event.preventDefault(); });
    on(viewport, 'pointerdown', event => {
      if (!visible || event.button !== 0 || fingers.size >= 2 || event.metaKey || event.ctrlKey) return;
      stop();
      const at = point(event);
      fingers.set(event.pointerId, {at, start:at});
      // Capture on the link so a tap on a stationary cover is still a native click.
      if (event.isTrusted) event.target.setPointerCapture(event.pointerId);
      if (fingers.size === 2) dragging = true;
    });
    on(viewport, 'pointermove', event => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const to = point(event);
      if (!dragging && Math.hypot(to.x-finger.start.x, to.y-finger.start.y) < 5) return;
      dragging = true;
      viewport.classList.add('is-panning');
      const other = [...fingers.values()].find(f => f !== finger);
      if (other) {
        const distance = p => Math.hypot(p.x-other.at.x,p.y-other.at.y);
        const mid = p => ({x:(p.x+other.at.x)/2, y:(p.y+other.at.y)/2});
        const ratio = Math.max(4,distance(to)) / Math.max(4,distance(finger.at));
        adjust(zoomAt(view, pose, ratio, mid(finger.at), mid(to)));
      } else {
        adjust(zoomAt(view, pose, 1, finger.at, to));
      }
      finger.at = to;
    });
    function release(event) {
      if (!fingers.delete(event.pointerId)) return;
      if (dragging) ignoreClickUntil = performance.now() + 350;
      if (fingers.size) return;
      dragging = false;
      viewport.classList.remove('is-panning');
    }
    for (const name of ['pointerup','pointercancel','lostpointercapture']) on(viewport,name,release);
    on(viewport, 'click', event => {
      if (visible && event.detail && performance.now() < ignoreClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, {capture:true});
    on(field,'focusin',event => {
      if (!visible || fingers.size) return;
      const index = links.indexOf(event.target);
      if (index < 0) return;
      const tile = view.tiles[index];
      const x = pose.x + tile.x * pose.scale, y = pose.y + tile.y * pose.scale;
      if (x < -1 || y < -1 || x + tile.width*pose.scale > view.width+1 || y + tile.height*pose.scale > view.height+1) {
        visit(index);
      }
    });
    on(document, 'keydown', event => {
      if (!visible || event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || document.querySelector('dialog[open]')) return;
      const key = event.key;
      if (!panel.hidden) {
        if (key === 'Escape') {event.preventDefault();search(false,true);}
        return;
      }
      const local = tools.contains(event.target) || viewport.contains(event.target);
      if (!local && (!armed || event.target !== document.body)) return;
      const frame = viewport.getBoundingClientRect();
      if (frame.bottom <= 0 || frame.top >= innerHeight) return;
      const shift = Math.min(view.width, view.height) * .22;
      const move = {ArrowLeft:[shift,0],ArrowRight:[-shift,0],ArrowUp:[0,shift],ArrowDown:[0,-shift]}[key];
      if (move) adjust(bounded(view,pose.scale,pose.x+move[0],pose.y+move[1]));
      else if (key === '+' || key === '=' || key === '-') adjust(zoomAt(view,pose,key === '-' ? 1/1.4 : 1.4,center()));
      else if (key === '0' || key === 'Escape') fit();
      else if (key === '/') search(true);
      else return;
      event.preventDefault();
    });

    function sync(show, layout) {
      if (visible === show && (!show || view === layout)) return;
      stop();
      tools.hidden = !show;
      viewport.classList.toggle('map-visible', show);
      if (show) {
        const label = section.classList.contains('intro-static') ? (ru ? 'К странам' : 'Countries') : nextLabel;
        nextButton.title = label;
        nextButton.setAttribute('aria-label', label);
        nextButton.querySelector('span').textContent = label;
        if (visible && selected >= 0) pose = frameTile(layout,layout.tiles[selected]);
        else if (visible) pose = bounded(layout,pose.scale,pose.x*layout.width/view.width,pose.y*layout.height/view.height);
        else { arm(false); pose = overview(); }
        view = layout;
        field.setAttribute('aria-describedby',guide.id);
        paint(pose);
      } else {
        search(false);
        arm(false);
        select(-1);
        fingers.clear();
        dragging = false;
        viewport.classList.remove('map-zoomed','is-panning');
        field.removeAttribute('aria-describedby');
      }
      visible = show;
    }
    return {
      get visible() { return visible; },
      sync,
      snapshot() {
        if (!visible) return null;
        return {armed, project:links[selected]?.dataset.project, scale:pose.scale,
          x:pose.x / view.width, y:pose.y / view.height};
      },
      restore(saved) {
        if (!visible || !saved) return;
        stop();
        arm(saved.armed);
        select(links.findIndex(link => link.dataset.project === saved.project));
        paint(selected < 0 ? bounded(view, saved.scale, saved.x * view.width, saved.y * view.height)
          : frameTile(view, view.tiles[selected]));
      },
      enter(lucky) {
        if (!visible) return;
        arm(true);
        if (lucky) random();
        else {
          select(-1);
          if (pose.scale !== 1 || pose.x || pose.y) travel(overview());
        }
      },
      destroy() { sync(false); stop(); events.abort(); }
    };
  }
  window.IRI_POSTER_MAP = {mount, zoomAt, frameTile, bounded};
})();
