/* The opening enters the Moscow mark through the same pixel the scroll camera leaves. */
(() => {
  'use strict';
  const geometry = window.IRI_INTRO_GEOMETRY;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => {const t = clamp(value); return t * t * (3 - 2 * t);};
  const phosphorGreen = '#d0f254';

  // The live field and the repeating print are two exposures of the same tile.
  // Use one colour curve so the original tile cannot survive as a dark dot.
  function greenExposure(pitch) {
    return smooth(Math.log(50 / Math.max(1, pitch)) / Math.log(40));
  }

  function createTyper(element) {
    const text = element.textContent;
    const accessible = document.createElement('span');
    accessible.className = 'sr-only';
    accessible.textContent = text;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const shown = document.createTextNode('');
    const remainder = document.createElement('span');
    remainder.style.visibility = 'hidden';
    remainder.textContent = text;
    visual.append(shown, remainder);
    element.replaceChildren(accessible, visual);
    let count = -1;
    return {length:text.length, write(length) {
      const next = Math.max(0, Math.min(text.length, length));
      if (next === count) return;
      count = next;
      shown.data = text.slice(0, count);
      remainder.textContent = text.slice(count);
    }, destroy() {element.textContent = text;}};
  }

  function drawCover(ctx, image, rectangle, sx, sy) {
    const x = rectangle.x * sx, y = rectangle.y * sy;
    const w = rectangle.width * sx, h = rectangle.height * sy;
    if (!image.complete || !image.naturalWidth || !w || !h) return;
    const fit = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / fit, sh = h / fit;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }

  function posterTexture(ctx, images, view, width) {
    const texture = document.createElement('canvas');
    texture.width = width;
    texture.height = Math.max(1, Math.round(width * view.height / view.width));
    const paint = texture.getContext('2d', {alpha:false});
    paint.fillStyle = '#121311';
    paint.fillRect(0,0,texture.width,texture.height);
    images.forEach((img, i) => drawCover(paint, img, view.tiles[i], texture.width / view.width, texture.height / view.height));
    return {pattern:ctx.createPattern(texture, 'repeat'), width:texture.width, height:texture.height};
  }

  function mount(section, {reducedMotion, effectsEnabled = () => true, lang, autoplay = true}) {
    const stage = section.querySelector('.intro-stage');
    const cameraBox = section.querySelector('.intro-camera');
    const caption = section.querySelector('.intro-caption');
    const playback = section.querySelector('.intro-playback');
    const toggle = playback.querySelector('[data-intro-toggle]');
    const skip = playback.querySelector('[data-intro-skip]');
    const step = playback.querySelector('[data-intro-step]');
    const guide = step.lastElementChild;
    const scrub = playback.querySelector('.intro-progress');
    const viewport = section.querySelector('.poster-window');
    const map = window.IRI_POSTER_MAP.mount(section, {
      lang, motion: () => !reducedMotion.matches && effectsEnabled(),
      next: () => staticMode ? document.querySelector('.header-links a[href="#roadmap"]').click() : finishOpening()
    });
    const ru = lang === 'ru';
    const duration = 3200;
    const grid = section.querySelector('.intro-grid');
    const field = section.querySelector('.intro-posters');
    const links = [...field.querySelectorAll('.scene-poster')];
    const images = links.map(link => link.querySelector('img'));
    const items = images.map(image => ({
      width:Number(image.getAttribute('width')), height:Number(image.getAttribute('height'))
    }));
    const logo = section.querySelector('.intro-logo');
    const canvas = section.querySelector('.intro-pixels');
    const copy = section.querySelector('.intro-copy');
    const ctx = canvas.getContext('2d');
    const globeCanvas = section.querySelector('.intro-globe');
    const globeCtx = globeCanvas.getContext('2d');
    const svg = logo.querySelector('.iri-logo');
    const pathData = svg.querySelector('path').getAttribute('d');
    const markBounds = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    const markAspect = markBounds[3] / markBounds[2];
    // Isolate the short horizontal glitch from the scroll-driven camera pose.
    const face = document.createElement('div');
    face.className = 'logo-crt-face';
    logo.append(face);
    face.append(svg);
    const path = ctx && typeof Path2D === 'function' ? new Path2D(pathData) : null;
    const typers = [...copy.querySelectorAll('[data-intro-type]')].map(createTyper);
    const totalChars = typers.reduce((sum, part) => sum + part.length, 0);
    const extras = [...copy.children].filter(child => !child.hasAttribute('data-intro-type'));
    let view, textures, dpr, progress, staticMode;
    const canPlay = Boolean(globeCtx && window.IRI_GLOBE?.drawIntro && window.IRI_WORLD);
    let openingElapsed = 0, previousOpeningTick, paused = false;
    let openingDone = !autoplay || !canPlay || Boolean(location.hash && location.hash !== '#top');
    let raf = 0, destroyed = false, posterPainted = false, imageRevision = 0;
    let lastPixelFrame = '', previousPose = '', currentZoomControls;
    let startedTyping, typingDirection = 1;
    let visibility = true;
    const seenLinks = [];
    const seenExtras = [];

    function exposeLink(i, exposed) {
      if (seenLinks[i] === exposed) return;
      seenLinks[i] = exposed;
      links[i].tabIndex = exposed ? 0 : -1;
      if (exposed) links[i].removeAttribute('aria-hidden');
      else links[i].setAttribute('aria-hidden', 'true');
    }
    function resetStaticStyles() {
      [field, grid, logo, canvas, globeCanvas, copy, ...extras, ...links].forEach(node => node.removeAttribute('style'));
      links.forEach((_, i) => exposeLink(i, true));
      field.inert = false; copy.inert = false; copy.removeAttribute('aria-hidden');
      extras.forEach((extra, i) => {extra.inert = false; seenExtras[i] = undefined;});
      typers.forEach(typer => typer.write(typer.length));
    }
    // The pinned camera starts directly below the existing site header.
    const inset = () => parseFloat(getComputedStyle(stage).top) || 0;
    const distance = () => Math.max(1, section.offsetHeight - stage.clientHeight);
    function sectionsProgress() {
      const t = clamp((inset() - section.getBoundingClientRect().top) / distance());
      // Let the reader stop on the exact mosaic without hunting for a single scroll position.
      const hold = .065, wall = geometry.wallStop;
      if (t < wall - hold) return wall * t / (wall - hold);
      if (t > wall + hold) return wall + (1 - wall) * (t - wall - hold) / (1 - wall - hold);
      return wall;
    }
    const beforeWall = () => progress < geometry.wallStop - .01;
    const beforeCopy = () => progress < .81;
    function controls() {
      const reveal = 1 - smooth((progress - .015) / .16);
      caption.style.opacity = reveal;
      caption.hidden = !reveal;
      caption.inert = reveal < .5;
      const atWall = openingDone && progress === geometry.wallStop;
      playback.hidden = atWall;
      map.sync(atWall, view);
      const playing = !openingDone && !paused;
      const label = openingDone ? (ru ? 'Повторить' : 'Replay')
        : playing ? (ru ? 'Пауза' : 'Pause') : (ru ? 'Продолжить' : 'Resume');
      const icon = openingDone ? '↺' : playing ? 'Ⅱ' : '▶';
      const text = icon + ' ' + label;
      if (toggle.textContent !== text) toggle.textContent = text;
      toggle.hidden = !canPlay || !effectsEnabled();
      const direction = beforeWall() ? (ru ? 'Листайте вниз' : 'Scroll down')
        : beforeCopy() ? (ru ? 'Об ИРИ' : 'About IRI') : (ru ? 'К пилоту' : 'View pilot');
      if (guide.textContent !== direction) guide.textContent = direction;
      skip.hidden = !beforeWall();
      scrub.hidden = toggle.hidden;
      const value = openingDone ? 1 : openingElapsed / duration;
      scrub.value = Math.round(value * 1000);
      scrub.setAttribute('aria-valuetext', Math.round(value * 100) + '%');
      playback.style.setProperty('--played', value * 100 + '%');
    }
    function schedule() {
      if (!raf && !destroyed && !document.hidden) raf = requestAnimationFrame(update);
    }
    function resize() {
      if (destroyed) return;
      const nextStatic = reducedMotion.matches || !path || !links.length;
      if (nextStatic !== staticMode) {
        map.sync(false);
        staticMode = nextStatic;
        section.classList.toggle('intro-static', staticMode);
        playback.hidden = staticMode;
        if (staticMode) {
          openingDone = true;
          caption.hidden = true;
          releaseGlobe();
          resetStaticStyles();
        }
        seenExtras.length = 0; previousPose = ''; lastPixelFrame = ''; currentZoomControls = undefined;
      }
      const width = viewport.clientWidth, height = viewport.clientHeight;
      if (!width || !height) return;
      const density = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(width, height));
      if (!view || width !== view.width || height !== view.height || density !== dpr) {
        view = geometry.layout(items, width, height);
        cameraBox.classList.toggle('intro-portrait', view.portrait);
        if (!openingDone && effectsEnabled()) {
          // The reverse zoom reveals the whole print before scrolling can trigger lazy loading.
          images.forEach(image => {image.loading = 'eager';});
        }
        dpr = density; canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
        textures = null; lastPixelFrame = ''; previousPose = '';
      }
      if (staticMode) {
        const wall = geometry.wallStop;
        map.sync(true, view);
        applyPosters(geometry.frame(view,wall), wall, geometry.posterCamera(view,wall), true);
        return;
      }
      update(performance.now());
    }
    function paintMosaic(frame) {
      const {zoom, camera, logo:mark} = frame;
      if (zoom <= 0 || frame.logoOpacity > 0) {
        if (posterPainted) ctx.clearRect(0,0,view.width,view.height);
        posterPainted = false; lastPixelFrame = '';
        return;
      }
      const key = [camera.scale, camera.x, camera.y, imageRevision, effectsEnabled()].join(':');
      if (key === lastPixelFrame) return;
      lastPixelFrame = key; posterPainted = true;
      const {width:w, height:h} = view;
      const pitch = Math.max(w,h) * camera.scale;
      const cx = camera.x + w * camera.scale / 2, cy = camera.y + h * camera.scale / 2;
      const units = mark.width / 228 * pitch;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.save();
      const left = cx - units * 94, top = cy - units * 40;
      const signal = effectsEnabled() ? smooth(Math.log(16 / pitch) / Math.log(8)) : 0;
      if (signal > 0) {
        // The ghosts track the screen in CSS pixels, independently of the camera zoom.
        ctx.globalAlpha = signal;
        for (const [offset, colour] of [[4, 'rgba(0,214,255,.5)'], [-4, 'rgba(255,46,92,.55)']]) {
          ctx.setTransform(dpr * units, 0, 0, dpr * units, dpr * (left + offset), dpr * top);
          ctx.fillStyle = colour;
          ctx.fill(path);
        }
        ctx.setTransform(dpr,0,0,dpr,0,0);
      }
      // When very close, the whole viewport lies inside the central letter stroke.
      // Avoid feeding a million-pixel clipping path to the compositor.
      if (units * 10 < Math.max(w,h)) {
        ctx.translate(cx,cy); ctx.scale(units,units); ctx.translate(-94,-40);
        ctx.clip(path); ctx.setTransform(dpr,0,0,dpr,0,0);
      }
      ctx.fillStyle = phosphorGreen;
      ctx.globalAlpha = 1;
      ctx.fillRect(0,0,w,h);
      const pigment = greenExposure(pitch);
      if (pigment < .999) {
        if (!textures) textures = [posterTexture(ctx,images,view,28), posterTexture(ctx,images,view,192)];
        // Once the green has cleared, resolve the small print into the detailed print
        // over several frames. Both patterns share the live tile's exact registration.
        const detail = smooth((pitch - 50) / 35);
        textures.forEach((texture, i) => {
          const alpha = i === 0 ? (detail < 1 ? 1 - pigment : 0) : detail;
          if (!texture.pattern || !alpha) return;
          const matrix = new DOMMatrix().translate(camera.x,camera.y)
            .scale(w * camera.scale / texture.width, h * camera.scale / texture.height);
          texture.pattern.setTransform(matrix);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = texture.pattern;
          ctx.fillRect(0,0,w,h);
        });
      }
      if (signal > 0) {
        // Two lit rows and one dark row. The clip above confines the raster to the mark.
        const firstRow = (top + 2) % 3 - 3;
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.globalAlpha = signal;
        ctx.beginPath();
        for (let row = firstRow; row < h; row += 3) ctx.rect(0, row, w, 1);
        ctx.fill();
      }
      ctx.restore();
    }
    function applyPosters(frame, poseProgress, eye, interactive) {
      const {camera} = frame;
      const canPick = interactive && camera.scale > .23 && frame.zoom < .27;
      if (currentZoomControls !== canPick) {
        field.inert = !canPick;
        currentZoomControls = canPick;
      }
      const poseKey = Math.min(poseProgress,geometry.wallStop).toFixed(5) + ':' + canPick;
      if (poseKey !== previousPose) {
        previousPose = poseKey;
        links.forEach((link, i) => {
          const p = geometry.pose(view, i, poseProgress, 1, eye);
          const tile = view.tiles[i];
          // Transform the original tile uniformly, keeping its image crop and hit box together.
          link.style.width = tile.width+'px'; link.style.height = tile.height+'px';
          link.style.transform = `translate3d(${p.x}px,${p.y}px,0) scale(${p.scale})`;
          link.style.setProperty('--depth-shade', p.shade);
          link.style.opacity = p.opacity;
          link.style.visibility = p.opacity < .001 ? 'hidden' : 'visible';
          link.style.zIndex = p.layer;
          const inView = p.x < view.width && p.x + p.width > 0 && p.y < view.height && p.y + p.height > 0;
          // Keep thumbnails on distant planes. The browser keeps the current bitmap
          // while it fetches the larger candidate for a face approaching the viewer.
          const image = images[i];
          if (inView && p.scale > 1.05 && image.naturalWidth && !image.srcset &&
              p.width * dpr > image.naturalWidth * 1.15 && items[i].width > image.naturalWidth) {
            image.srcset = image.dataset.full;
          }
          exposeLink(i, canPick && inView && p.opacity > .15);
        });
      }
      if (!map.visible) field.style.transform = 'translate3d('+camera.x+'px,'+camera.y+'px,0) scale('+camera.scale+')';
      const pitch = Math.max(view.width, view.height) * camera.scale;
      field.style.setProperty('--source-pigment', greenExposure(pitch));
      // At this magnification the very same tile, at exactly these coordinates,
      // is already present in the repeat beneath it. Hand off before it is subpixel.
      field.style.opacity = 1 - smooth((30 - pitch) / 24);
      field.style.visibility = frame.logoOpacity >= 1 ? 'hidden' : 'visible';
    }
    function setMark(x, y, width, height, opacity) {
      logo.style.width = width+'px'; logo.style.height = height+'px';
      logo.style.transform = `translate3d(${x}px,${y}px,0)`;
      logo.style.opacity = opacity;
      logo.classList.toggle('logo-on-air', opacity === 1);
    }
    function releaseGlobe() {
      globeCanvas.hidden = true;
      if (globeCanvas.width !== 1) globeCanvas.width = globeCanvas.height = 1;
      logo.style.removeProperty('--logo-split');
    }
    function paintGeography(shot) {
      const {globe, markWidth, markOpacity} = shot;
      const {width, height} = view;
      // Render vectors at screen density, independently of the low-res mosaic print.
      const density = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(8000000 / (width * height)));
      const w = Math.round(width * density), h = Math.round(height * density);
      if (w !== globeCanvas.width || h !== globeCanvas.height) {
        globeCanvas.width = w; globeCanvas.height = h;
      }
      globeCanvas.hidden = false;
      globeCanvas.style.opacity = globe.opacity;
      globeCtx.setTransform(w/width, 0, 0, h/height, 0, 0);
      globeCtx.clearRect(0, 0, width, height);
      const moscow = window.IRI_GLOBE.drawIntro(globeCtx, globe);
      const markHeight = markWidth * markAspect;
      logo.style.setProperty('--logo-split', Math.min(4, markWidth * .013)+'px');
      setMark(moscow.x - markWidth/2, moscow.y - markHeight/2, markWidth, markHeight, moscow.visible ? markOpacity : 0);
      grid.style.opacity = 0;
      field.style.visibility = 'hidden';
      field.inert = true;
      currentZoomControls = false;
      canvas.style.visibility = 'hidden';
      copy.style.visibility = 'hidden';
      copy.inert = true;
    }
    function applyCopy(typed) {
      copy.style.visibility = typed > 0 ? 'visible' : 'hidden';
      copy.inert = typed <= 0;
      if (typed > 0) copy.removeAttribute('aria-hidden'); else copy.setAttribute('aria-hidden','true');
      let remaining = Math.floor(typed * totalChars);
      for (const typer of typers) {typer.write(remaining); remaining -= typer.length;}
      extras.forEach((extra, i) => {
        const opacity = extra.matches('a,button') ? smooth((typed - .91) / .09) : smooth(typed / .1);
        extra.style.opacity = opacity;
        const inert = opacity < .98;
        if (seenExtras[i] !== inert) {extra.inert = inert; seenExtras[i] = inert;}
      });
    }
    function update(now) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (destroyed || staticMode || !view) return;
      const next = sectionsProgress();
      if (progress !== undefined && Math.abs(next - progress) > .00001) typingDirection = Math.sign(next-progress);
      progress = next;
      const scrollFrame = geometry.frame(view, progress);
      let frame = scrollFrame, poseProgress = progress;
      if (!openingDone) {
        const delta = paused ? 0 : Math.max(0, now - (previousOpeningTick ?? now));
        previousOpeningTick = now;
        openingElapsed = Math.min(duration, openingElapsed + delta);
        openingDone = openingElapsed >= duration || progress > .01 || !effectsEnabled();
      }
      controls();
      if (!openingDone) {
        const shot = geometry.opening(view, openingElapsed / duration * geometry.openingDuration);
        if (shot.frame === null) {
          paintGeography(shot);
          if (visibility && !paused) schedule();
          return;
        }
        frame = shot.frame;
        poseProgress = shot.posterProgress;
      }
      if (!globeCanvas.hidden) releaseGlobe();
      canvas.style.visibility = 'visible';
      // Direct links to later sections can settle without running an offscreen animation.
      if (!visibility && progress >= 1 && previousPose !== '') return;
      const eye = geometry.posterCamera(view, poseProgress);
      applyPosters(frame, poseProgress, eye, openingDone);
      grid.style.opacity = frame.gridOpacity;
      // A plane behind the last poster gives the same camera a distant reference.
      const pitch = Math.max(1, 32 * eye.gridScale * frame.camera.scale);
      grid.style.backgroundSize = `${pitch}px ${pitch}px`;
      grid.style.backgroundPosition = `${frame.camera.x + eye.gridX * frame.camera.scale}px ${frame.camera.y + eye.gridY * frame.camera.scale}px`;
      const mark = frame.logo;
      // At the one-pixel camera pose the mosaic and the live SVG have the same silhouette.
      setMark(mark.x, mark.y, mark.width, mark.height, frame.logoOpacity > 0 ? 1 : 0);
      paintMosaic(frame);
      let typed = frame.copyProgress;
      if (typed <= 0 || typingDirection < 0) startedTyping = undefined;
      else if (typed < 1 && effectsEnabled()) {
        // A reader pausing on this frame still gets the rest of the sentence.
        // Scrolling ahead finishes it early; scrolling back rewinds it.
        if (startedTyping === undefined) startedTyping = now - typed * 1250;
        typed = Math.max(typed, clamp((now - startedTyping) / 1250));
      }
      applyCopy(!effectsEnabled() && typed > 0 ? 1 : typed);
      if (visibility && ((!openingDone && !paused) || (effectsEnabled() && typed > 0 && typed < 1 && typingDirection > 0))) schedule();
    }
    function imageReady() {textures = null; imageRevision++; previousPose = ''; schedule();}
    function visibilityChange() {
      if (document.hidden) {cancelAnimationFrame(raf); raf=0; previousOpeningTick = undefined;}
      else schedule();
    }
    function seek(position, behavior = 'instant') {
      const top = window.scrollY + section.getBoundingClientRect().top - inset();
      window.scrollTo({top:top + distance() * position, behavior});
      if (behavior === 'instant') update(performance.now());
    }
    function goToPosters({focus = false, random = false} = {}) {
      openingDone = true;
      if (staticMode) viewport.scrollIntoView({behavior:'instant'});
      else seek(geometry.wallStop);
      map.enter(random);
      if (focus) field.focus({preventScroll:true});
    }
    function scrubOpening() {
      openingElapsed = Number(scrub.value) * duration / 1000;
      previousOpeningTick = undefined;
      paused = true;
      openingDone = openingElapsed >= duration;
      if (location.hash !== '#top') history.replaceState(null, '', '#top');
      seek(0);
    }
    function restart() {
      if (staticMode) { section.scrollIntoView({behavior:'instant'}); return; }
      openingElapsed = 0;
      previousOpeningTick = undefined;
      paused = false;
      openingDone = !effectsEnabled() || !canPlay;
      images.forEach(image => {image.loading = 'eager';});
      seek(0);
    }
    function togglePlayback() {
      if (openingDone) {
        if (location.hash !== '#top') history.pushState(null, '', '#top');
        restart();
        return;
      }
      paused = !paused;
      previousOpeningTick = undefined;
      update(performance.now());
    }
    function finishOpening() {
      openingDone = true;
      seek(1);
      copy.querySelector('a').focus({preventScroll:true});
    }
    function advance() {
      if (beforeWall()) {
        document.querySelector('.header-links a[href="#projects"]').click();
      } else if (beforeCopy()) {
        finishOpening();
      } else {
        document.querySelector('.header-links a[href="#roadmap"]').click();
      }
    }
    scrub.addEventListener('input', scrubOpening);
    toggle.addEventListener('click', togglePlayback);
    skip.addEventListener('click', finishOpening);
    step.addEventListener('click', advance);
    section.classList.add('intro-enhanced');
    const ro = new ResizeObserver(resize);
    ro.observe(viewport);
    const io = new IntersectionObserver(entries => {visibility = entries[0].isIntersecting; schedule();});
    io.observe(stage);
    images.forEach(image => image.addEventListener('load',imageReady));
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',visibilityChange);
    reducedMotion.addEventListener('change',resize);
    resize();
    return {goToPosters, restart, refresh:resize, mapState:map.snapshot,
      restoreMap(state) { resize(); map.restore(state); },
      destroy() {
      destroyed = true; cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      map.destroy();
      scrub.removeEventListener('input', scrubOpening);
      toggle.removeEventListener('click', togglePlayback);
      skip.removeEventListener('click', finishOpening);
      step.removeEventListener('click', advance);
      window.removeEventListener('scroll',schedule); window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibilityChange); reducedMotion.removeEventListener('change',resize);
      images.forEach(image => image.removeEventListener('load',imageReady));
      typers.forEach(typer => typer.destroy());
      logo.replaceChild(svg, face);
      releaseGlobe();
      resetStaticStyles();
      section.classList.remove('intro-enhanced','intro-static');
    }};
  }
  window.IRI_INTRO = {mount};
})();
