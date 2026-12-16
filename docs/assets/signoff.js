/* Landing page only. The build and the RU/EN switch use the same markup. */
(() => {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const clamp = n => Math.min(1, Math.max(0, n));

  function render(lang, logo) {
    const {esc, projectList} = window.IRI_RENDER;
    const {projects, roadmap, footer, contact} = window.IRI_CONTENT[lang];
    const {email, site} = window.IRI_CONTACT;
    const ru = lang === 'ru';
    const titles = projectList(projects.items).sort((a,b) => a.title.localeCompare(b.title, lang));
    const places = [...roadmap.pilot, ...roadmap.markets];
    const institutes = roadmap.practices;
    const labels = ru ? {
      projects:'Проекты', countries:'Страны', institutes:'Институты', discuss:'Обсудить показ',
      close:'Закрыть', contacts:'Контакты', back:'В начало', all:'Все постеры', map:'Карта стран',
      privacy:'Политика обработки персональных данных', nav:'Карта сайта', brand:'ИРИ'
    } : {
      projects:'Projects', countries:'Countries', institutes:'Institutions', discuss:'Discuss a screening',
      close:'Close', contacts:'Contacts', back:'Back to top', all:'All posters', map:'Country map',
      privacy:'Personal data policy', nav:'Site map', brand:'IRI'
    };
    const arrow = '<span aria-hidden="true">↗</span>';
    const toggle = (id, items) => `<button type="button" id="switch-${id}" data-section="${id}" aria-controls="end-${id}" aria-expanded="false">${labels[id]}${
      items ? `<sup>${pad(items.length)}</sup>` : '<span aria-hidden="true">+</span>'}</button>`;
    const number = i => `<span class="end-number" aria-hidden="true">${pad(i+1)}</span>`;
    const region = (place, i, type) => {
      const prefix = type === 'countries' ? 'market' : 'practice';
      const first = i === 0;
      const anchor = type ? ` id="${prefix}-${esc(place.id)}"` : '';
      const alias = type && first ? ` id="${prefix}s"` : '';
      const market = type === 'institutes' ? `<small>${esc(place.market)}</small>` : '';
      return `<li${anchor}><a${alias} href="regions/${encodeURIComponent(place.id)}.html?lang=${lang}">${type === 'institutes' ? '' : number(type ? i+roadmap.pilot.length : i)}<span>${esc(place.name)}${market}</span></a></li>`;
    };
    const panel = (key, contents, shortcut = '') => `<div id="end-${key}" class="end-panel" role="region" aria-labelledby="switch-${key}">
      ${shortcut}<div class="end-scroll" tabindex="0" role="group" aria-label="${labels[key]}">${contents}</div>
    </div>`;
    return `<footer id="transmission" class="broadcast-end" role="contentinfo">
      <iri-signoff>
        <nav id="site-map" aria-label="${labels.nav}">
          <div class="end-menu">
            ${toggle('projects', titles)}
            ${toggle('countries', places)}
            ${toggle('institutes', institutes)}
            <span id="model"><a id="end-request" href="partnership.html?lang=${lang}&amp;format=distribution">${labels.discuss} ${arrow}</a></span>
          </div>
          <div class="end-frame">
            <span class="end-guides" aria-hidden="true"></span>
            <div class="end-mark" aria-hidden="true">${logo}<canvas width="1" height="1" hidden></canvas></div>
            <div class="end-directory">
              <button type="button" class="end-close">${labels.close} <span aria-hidden="true">×</span></button>
              ${panel('projects', `<ol role="list">${titles.map((item, i) =>
                `<li><a href="#project-${esc(item.id)}" data-project="${esc(item.id)}" aria-haspopup="dialog">${number(i)}<span>${esc(item.title)}</span></a></li>`
              ).join('')}</ol>`, `<a class="end-shortcut" href="#projects">${labels.all} ${arrow}</a>`)}
              ${panel('countries', `<ol role="list">${roadmap.pilot.map((place,i) => region(place,i)).join('')}${
                roadmap.markets.map((place,i) => region(place,i,'countries')).join('')}</ol>`,
                `<a class="end-shortcut" href="#roadmap">${labels.map} ${arrow}</a>`)}
              ${panel('institutes', `<ul role="list">${institutes.map((place,i) => region(place,i,'institutes')).join('')}</ul>`)}
              ${panel('contacts', `<div class="end-address">
                <span>${esc(footer.credit)}</span>
                <a href="mailto:${esc(email)}" title="${esc(contact.label)}">${esc(email)}</a>
                <a href="${esc(site)}" target="_blank" rel="noopener">${esc(footer.site)} ${arrow}</a>
                <a href="privacy.html?lang=${lang}">${labels.privacy}</a>
              </div>`)}
            </div>
          </div>
          <div class="end-transport">
            <div id="contact"><span>© ${labels.brand}</span><span aria-hidden="true">·</span>${toggle('contacts')}</div>
            <span class="end-slate" lang="en">END OF TRANSMISSION</span>
            <a class="end-rewind" href="#top"><span aria-hidden="true">◀◀</span> ${labels.back}</a>
            <span class="end-counter" aria-hidden="true" hidden></span>
          </div>
        </nav>
      </iri-signoff>
    </footer>`;
  }

  window.IRI_SIGNOFF = {render};
  if (typeof document === 'undefined') return;

  function timecode(frames) {
    return [Math.floor(frames / 90000) % 100, Math.floor(frames / 1500) % 60,
      Math.floor(frames / 25) % 60, frames % 25].map(pad).join(':');
  }

  function raster(mark, svg, canvas) {
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx || !window.Path2D) return null;
    const palette = getComputedStyle(mark);
    const green = palette.color;
    const white = palette.getPropertyValue('--bone').trim();
    const black = palette.getPropertyValue('--field').trim();
    const {width, height} = svg.viewBox.baseVal;
    // Whole multiples of 57 × 20 keep the logo's 228 × 80 viewBox on a square grid.
    const cols = 57 * Math.max(1, Math.min(5, Math.round(mark.clientWidth / 355)));
    const rows = Math.round(cols * height / width);
    const bleed = 4;
    canvas.width = cols + 2 * bleed;
    canvas.height = rows + 2 * bleed;
    canvas.style.setProperty('--raster-width', 100 * canvas.width / cols + '%');
    ctx.translate(bleed, bleed);
    ctx.save();
    ctx.scale(cols / width, rows / height);
    ctx.fill(new Path2D(svg.querySelector('path').getAttribute('d')));
    ctx.restore();
    const pixels = ctx.getImageData(bleed, bleed, cols, rows).data;
    const cells = new Map();
    for (let i = 0; i < cols * rows; i++) {
      if (pixels[4*i + 3] < 110) continue;
      const x = i % cols, y = Math.floor(i / cols);
      const noise = Math.random();
      cells.set(i, {x, y, noise, dx: Math.round(Math.random()*6-3), dy: Math.round(Math.random()*2-1),
        start: .32 * x / cols + .17 * y / rows + .26 * noise});
    }
    const disturbed = new Set();
    function clear() {
      ctx.clearRect(-bleed, -bleed, canvas.width, canvas.height);
    }
    function assemble(progress) {
      clear();
      ctx.fillStyle = green;
      const band = (progress - .52) * 4;
      for (const cell of cells.values()) {
        const {x, y, start, dx, dy} = cell;
        const t = clamp((progress - start) / .2);
        if (!t) continue;
        const offset = y / rows - band;
        const shift = Math.abs(offset) < .024 ? 3 : Math.abs(offset - .055) < .012 ? -2 : 0;
        ctx.globalAlpha = t;
        ctx.fillRect(x + Math.round(dx * (1-t)) + shift, y + Math.round(dy * (1-t)), 1, 1);
      }
      const settled = clamp((progress - .86) / .14);
      svg.style.opacity = settled;
      canvas.style.opacity = 1 - settled;
    }
    function touch(event) {
      const box = mark.getBoundingClientRect();
      const cx = (event.clientX - box.left) * cols / box.width;
      const cy = (event.clientY - box.top) * rows / box.height;
      const r = Math.min(125, Math.max(48, box.width * .093)) * cols / box.width;
      const now = performance.now();
      for (let y = Math.max(0, Math.floor(cy-r)); y < Math.min(rows, cy+r); y++) {
        for (let x = Math.max(0, Math.floor(cx-r)); x < Math.min(cols, cx+r); x++) {
          const cell = cells.get(y*cols+x);
          if (!cell) continue;
          const weight = 1 - Math.hypot(x + .5 - cx, y + .5 - cy) / r;
          if (weight <= 0) continue;
          cell.until = Math.max(cell.until || 0, now + 460 * weight);
          disturbed.add(cell);
        }
      }
      return disturbed.size > 0;
    }
    function trail(now) {
      clear();
      for (const cell of disturbed) {
        const power = clamp((cell.until - now) / 460);
        if (!power) { disturbed.delete(cell); continue; }
        ctx.globalAlpha = Math.min(1, power * (1.1 + cell.noise));
        ctx.fillStyle = black;
        ctx.fillRect(cell.x, cell.y, 1, 1);
        ctx.globalAlpha = power * (.22 + .76 * cell.noise);
        ctx.fillStyle = cell.noise > .85 ? white : green;
        ctx.fillRect(cell.x + Math.round(cell.dx * power), cell.y + Math.round(cell.dy * power), 1, 1);
      }
      return disturbed.size > 0;
    }
    clear();
    return {assemble, touch, trail};
  }

  // Preserve the open list when switching language replaces the landing DOM.
  let selected = '';
  function mount(el) {
    const find = selector => el.querySelector(selector);
    const mark = find('.end-mark');
    const svg = mark.querySelector('svg');
    const canvas = mark.querySelector('canvas');
    const directory = find('.end-directory');
    const panels = [...el.querySelectorAll('.end-panel')];
    const buttons = [...el.querySelectorAll('[data-section]')];
    const close = find('.end-close');
    const counter = find('.end-counter');
    const rewind = find('.end-rewind');
    const reduced = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const enabled = () => !reduced.matches && !document.body.matches('.quiet, .reduce-motion');
    const events = new AbortController();
    const {signal} = events;
    const panelFor = key => panels.find(panel => panel.id === 'end-' + key);
    const buttonFor = key => buttons.find(button => button.dataset.section === key);
    let visible = false, entered = false, surface, winding, frame, busy = false;

    function resetCanvas() {
      cancelAnimationFrame(frame);
      frame = 0;
      busy = false;
      canvas.hidden = true;
      canvas.style.removeProperty('opacity');
      svg.style.removeProperty('opacity');
    }
    function display(key) {
      mark.hidden = !!key;
      directory.hidden = !key;
      for (const panel of panels) panel.hidden = panel.id !== 'end-' + key;
    }
    function settle() {
      resetCanvas();
      display(selected);
      directory.style.removeProperty('opacity');
      directory.inert = false;
    }
    function paint(t) {
      if (!surface) surface = raster(mark, svg, canvas);
      if (surface) {
        canvas.hidden = false;
        surface.assemble(t);
      } else svg.style.opacity = t;
    }

    // Only the centre changes. A second click mid-transition supersedes the
    // pending destination, and list-to-list changes never pass through the mark.
    function select(next, {animate = true, intro = false, keyboard = false} = {}) {
      const previous = selected;
      const from = directory.hidden ? '' : panels.find(p => !p.hidden)?.id.slice(4);
      resetCanvas();
      selected = next;
      for (const button of buttons) button.setAttribute('aria-expanded', String(button.dataset.section === next));
      if (next && previous !== next) panelFor(next).querySelector('.end-scroll').scrollTop = 0;
      if (!next && previous) buttonFor(previous).focus({preventScroll:true});
      const finish = () => {
        settle();
        if (next && keyboard && document.activeElement === buttonFor(next)) close.focus({preventScroll:true});
      };
      if (!animate || !visible || document.hidden || !enabled() || (from === next && !intro)) { finish(); return; }

      busy = true;
      const start = performance.now();
      const fadeOut = intro ? 0 : from ? 175 : 345;
      const fadeIn = next ? (from ? 235 : 175) : intro ? 540 : 380;
      let swapped = false;
      directory.inert = true;
      function step(now) {
        const elapsed = Math.max(0, now - start);
        if (elapsed >= fadeOut + fadeIn) { finish(); return; }
        if (elapsed < fadeOut) {
          const t = 1 - elapsed / fadeOut;
          if (from) directory.style.opacity = t;
          else paint(t);
        } else {
          if (!swapped) { display(next); swapped = true; }
          const t = (elapsed - fadeOut) / fadeIn;
          if (next) directory.style.opacity = t;
          else paint(t);
        }
        frame = requestAnimationFrame(step);
      }
      step(start);
    }

    function disturb(event) {
      if (busy || selected || !visible || document.hidden || winding || !enabled()) return;
      surface ??= raster(mark, svg, canvas);
      if (!surface?.touch(event)) return;
      canvas.hidden = false;
      if (!frame) frame = requestAnimationFrame(fade);
    }
    function fade(now) {
      if (surface.trail(now)) frame = requestAnimationFrame(fade);
      else resetCanvas();
    }
    function update() {
      if (!visible || document.hidden || !enabled()) {
        settle();
        surface = null;
        if (document.hidden || !enabled()) cancelRewind();
      } else if (!entered && !selected) {
        select('', {intro:true});
      }
      if (visible) entered = true;
    }

    function cancelRewind() {
      if (!winding) return;
      winding.abort();
      winding = null;
      counter.hidden = true;
    }
    function rewindToStart(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const home = document.querySelector('.small-brand');
      if (!enabled()) {
        select('', {animate:false});
        home?.focus({preventScroll:true});
        return; // Normal #top handler.
      }
      event.preventDefault();
      event.stopPropagation();
      if (winding) return;
      settle();
      const start = performance.now(), from = scrollY;
      const frames = Math.max(1, Math.floor(start / 40));
      counter.textContent = timecode(frames);
      counter.hidden = false;
      winding = new AbortController();
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'pagehide', 'hashchange']) {
        window.addEventListener(type, cancelRewind, {passive:true, signal:winding.signal});
      }
      let tick = requestAnimationFrame(step);
      winding.signal.addEventListener('abort', () => cancelAnimationFrame(tick), {once:true});
      function step(now) {
        const t = clamp((now - start) / 1050);
        const remaining = 1 - t*t*(3 - 2*t);
        counter.textContent = timecode(Math.round(frames * remaining));
        window.scrollTo({top:from * remaining, behavior:'instant'});
        if (t < 1) tick = requestAnimationFrame(step);
        else {
          cancelRewind();
          select('', {animate:false});
          home.click();
          home.focus({preventScroll:true});
        }
      }
    }

    const toggle = (key, event) => select(selected === key ? '' : key, {keyboard:event.detail === 0});
    for (const button of buttons) {
      button.addEventListener('click', event => toggle(button.dataset.section, event), {signal});
    }
    close.addEventListener('click', () => select(''), {signal});
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || !visible || !selected || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      select('');
    }, {signal});
    mark.addEventListener('pointermove', disturb, {passive:true, signal});
    mark.addEventListener('pointerdown', disturb, {passive:true, signal});
    rewind.addEventListener('click', rewindToStart, {signal});
    // The globe normally handles the original market and institution anchors.
    // If it could not start, expose the matching link before scrolling to it.
    function revealFallbackLink() {
      if (!location.hash || document.querySelector('#roadmap.atlas-ready')) return;
      const target = document.getElementById(location.hash.slice(1));
      const panel = target?.closest('.end-panel');
      if (!panels.includes(panel)) return;
      select(panel.id.slice(4), {animate:false});
      target.scrollIntoView({block:'center', behavior:'instant'});
    }
    window.addEventListener('hashchange', () => {
      if (location.hash === '#contact') select('contacts');
      else if (location.hash === '#top') select('', {animate:false});
      else revealFallbackLink();
    }, {signal});

    select(location.hash === '#contact' ? 'contacts' : selected, {animate:false});
    queueMicrotask(revealFallbackLink);
    const view = new IntersectionObserver(entries => {
      for (const entry of entries) {
        visible = entry.isIntersecting && entry.intersectionRatio >= .12;
        update();
      }
    }, {threshold:[0, .12]});
    view.observe(find('.end-frame'));
    const effects = new MutationObserver(update);
    effects.observe(document.body, {attributes:true, attributeFilter:['class']});
    reduced.addEventListener('change', update, {signal});
    document.addEventListener('visibilitychange', update, {signal});
    return () => {
      events.abort();
      view.disconnect();
      effects.disconnect();
      cancelRewind();
      resetCanvas();
    };
  }

  // Upgrade both the statically rendered Russian page and subsequent translations.
  document.addEventListener('DOMContentLoaded', () => {
    customElements.define('iri-signoff', class extends HTMLElement {
      connectedCallback() { this.dispose = mount(this); }
      disconnectedCallback() { this.dispose?.(); }
    });
  }, {once:true});
})();
