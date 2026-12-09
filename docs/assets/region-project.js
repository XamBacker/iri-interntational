(() => {
  'use strict';

  function transformFrom(box, base) {
    if (!box.width || !box.height || !base.width || !base.height) return 'none';
    const x = box.left - base.left;
    const y = box.top - base.top;
    return `translate(${x}px, ${y}px) scale(${box.width / base.width}, ${box.height / base.height})`;
  }

  function mount(app, reduce, prepareFrame) {
    const dialog = app.querySelector('#region-project-dialog');
    if (typeof dialog?.showModal !== 'function') return;

    const title = dialog.querySelector('#region-project-dialog-title');
    const content = dialog.querySelector('[data-region-project-body]');
    const closeButton = dialog.querySelector('[data-region-project-close]');
    if (!title || !content || !closeButton) return;
    const consent = document.getElementById('cookie-dialog');
    const projects = new Map([...app.querySelectorAll('[data-region-project-detail]')]
      .map(detail => ['#' + detail.id, detail]));
    const links = new Map([...app.querySelectorAll('[data-region-project-open]')]
      .filter(link => projects.has(link.hash)).map(link => [link.hash, link]));
    const motionEnabled = () => !reduce.matches && typeof dialog.animate === 'function';
    const session = Date.now() + ':' + Math.random();
    let active, transition, finishTyping;
    let closing = false, backPending = false;

    function cancelTransition() {
      if (!transition) return;
      transition.onfinish = null;
      transition.cancel();
      transition = null;
    }

    function animate(from, to, duration, easing, complete) {
      if (!motionEnabled()) { complete(); return; }
      const base = dialog.getBoundingClientRect();
      transition = dialog.animate([
        {transform: transformFrom(from || base, base)},
        {transform: transformFrom(to || base, base)}
      ], {duration, easing, fill: 'both'});
      transition.onfinish = () => {
        complete();
        cancelTransition();
      };
    }

    function show(link, fromLocation = false) {
      if (active === link && !closing) return;
      const frame = link.closest('.atlas-project-frame');
      const detail = projects.get(link.hash);
      if (!frame || !detail) return;
      const previousBox = closing ? dialog.getBoundingClientRect() : null;
      cancelTransition();
      finishTyping?.();
      prepareFrame?.(frame);
      if (fromLocation) frame.scrollIntoView({block:'nearest', behavior:'instant'});
      const layout = detail.querySelector('.project-layout').cloneNode(true);
      const poster = layout.querySelector('img');
      if (poster) poster.loading = 'eager';
      title.textContent = detail.querySelector('h2').textContent;
      content.replaceChildren(layout);
      active = link;
      closing = false;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      closeButton.focus({preventScroll:true});
      const frameBox = frame.getBoundingClientRect();
      animate(previousBox || frameBox, null, 410, 'cubic-bezier(.18,.72,.24,1)', () => {});
      if (motionEnabled()) finishTyping = window.IRI_REVEALS?.typeFrames([dialog]);
    }

    function hide() {
      if (!active || closing) return;
      closing = true;
      const link = active;
      const openedBox = dialog.getBoundingClientRect();
      cancelTransition();
      finishTyping?.();
      finishTyping = null;
      const frame = link.closest('.atlas-project-frame');
      const {top, bottom} = frame.getBoundingClientRect();
      if (bottom <= 0 || top >= window.innerHeight) {
        frame.scrollIntoView({block:'nearest', behavior:'instant'});
      }
      animate(openedBox, frame.getBoundingClientRect(), 300, 'cubic-bezier(.55,0,.8,.45)', () => {
        dialog.close();
        content.replaceChildren();
        active = null;
        closing = false;
        link.focus({preventScroll:true});
      });
    }

    function syncLocation() {
      backPending = false;
      if (consent?.open) return;
      const link = links.get(location.hash);
      if (link) show(link, true);
      else hide();
    }

    function dismiss() {
      if (!active || closing || backPending) return;
      if (history.state?.iriRegionProject === session) {
        backPending = true;
        history.back();
      } else {
        history.replaceState(history.state, '', location.pathname + location.search);
        hide();
      }
    }

    app.classList.add('region-project-enhanced');
    app.addEventListener('click', event => {
      const link = event.target.closest('[data-region-project-open]');
      if (!link || links.get(link.hash) !== link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) {
        history.pushState({...history.state, iriRegionProject:session}, '', link.hash);
      }
      show(link);
    });
    closeButton.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dismiss();
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
    });
    reduce.addEventListener('change', () => {
      if (!reduce.matches) return;
      finishTyping?.();
      transition?.finish();
    });
    window.addEventListener('popstate', syncLocation);
    window.addEventListener('hashchange', syncLocation);
    if (consent?.open) consent.addEventListener('close', syncLocation, {once:true});
    else syncLocation();
  }

  window.IRI_REGION_PROJECTS = {mount};
})();
