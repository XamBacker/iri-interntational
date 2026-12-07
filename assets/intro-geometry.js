/* Geometry uses CSS pixels. The camera acts on the fully assembled field. */
(() => {
  'use strict';
  const {clamp, mix, tileLayout} = window.IRI_GEOMETRY;
  const smooth = t => t * t * (3 - 2 * t);
  const interval = (n, start, end) => clamp((n - start) / (end - start));
  const logoWidth = 228, logoHeight = 80;
  const focus = {x:94 / logoWidth, y:40 / logoHeight}; // In the stem of the middle Р.
  const wallStop = .31;
  const accents = [
    [.05,.13,.44], [.37,.04,.32], [.62,.14,.47], [.82,.06,.27],
    [.22,.62,.34], [.62,.69,.25], [.08,.71,.16], [.47,.48,.17], [.88,.64,.19]
  ];
  const portraitAccents = [
    [.05,.12,.33], [.63,.04,.24], [.44,.31,.32], [.06,.59,.27],
    [.70,.72,.18], [.56,.65,.11], [.18,.45,.13]
  ];

  // Start and duration in milliseconds, indexed by the existing scattered posters.
  const flights = [
    [155, 460], [510, 445], [242, 478], [742, 435], [865, 460],
    [333, 455], [618, 468], [423, 440], [683, 452]
  ];
  const arrivalDuration = Math.max(...flights.map(([start, duration]) => start + duration));

  function layout(items, width, height) {
    const portrait = width < 761 && width / height < 1.2 && !(height <= 500 && width >= height);
    const accentsForScreen = portrait ? portraitAccents : accents;
    let best, leastCrop = Infinity;
    for (let columns = 1; columns <= items.length; columns++) {
      const candidate = tileLayout(items, columns);
      const crop = Math.abs(Math.log(candidate.height * width / height));
      if (crop < leastCrop) { best = candidate; leastCrop = crop; }
    }
    // Round shared edges, not individual sizes: every row covers the viewport exactly.
    const tiles = best.tiles.map(tile => {
      const x = Math.round(tile.x * width), y = Math.round(tile.y / best.height * height);
      return {x, y, width:Math.round((tile.x + tile.width) * width) - x,
        height:Math.round((tile.y + tile.height) / best.height * height) - y};
    });
    const scattered = items.map((item, i) => {
      const accent = accentsForScreen[i];
      const [left, top, size] = accent || [((i * 37) % 91) / 100, ((i * 49) % 85) / 100, .10 + (i % 3) * .025];
      const ratio = item.width / item.height;
      const w = Math.max(1, Math.min(height * size * ratio, width * (portrait ? .39 : .28)));
      const h = w / ratio;
      const snap = n => Math.round(n / 16) * 16;
      return {x:clamp(snap(width * left), 0, Math.max(0, width - w)), y:clamp(snap(height * top), 0, Math.max(0, height - h)),
        width:w, height:h, accent:Boolean(accent)};
    });
    return {width, height, portrait, tiles, scattered};
  }

  function pose(view, index, progress, appearance = 1) {
    const from = view.scattered[index], to = view.tiles[index];
    const delay = (index % 5) * .006;
    const t = smooth(interval(progress, delay, .245));
    const load = from.accent ? smooth(interval(appearance, (index % 5) * .075, .62 + (index % 5) * .075)) : 0;
    const opacity = Math.max(load, smooth(interval(progress, from.accent ? 0 : .018 + delay, from.accent ? .09 : .19)));
    return {x:mix(from.x, to.x, t), y:mix(from.y, to.y, t),
      width:mix(from.width, to.width, t), height:mix(from.height, to.height, t), opacity};
  }

  function radialTrail(view, dx, dy, head, tail, width, height, opacity, split = 0) {
    const cx = view.width / 2, cy = view.height / 2;
    return {
      x1: cx + dx * tail, y1: cy + dy * tail,
      x2: cx + dx * head, y2: cy + dy * head,
      backWidth: width * tail, backHeight: height * tail,
      frontWidth: width * head, frontHeight: height * head, opacity, split
    };
  }

  function arrival(view, index, elapsedMs, targetPose = view.scattered[index]) {
    if (!view.scattered[index].accent) return null;
    const [start, duration] = flights[index];
    if (elapsedMs >= start + duration) return null;
    const t = clamp((elapsedMs - start) / duration);
    // The artwork and beam tip occupy one depth plane throughout the shot.
    // At impact both stop together; only the trailing end keeps moving.
    const landing = .73;
    const flight = interval(t, 0, landing);
    const head = flight / mix(2.4, 1, flight);
    const tail = smooth(interval(t, landing, 1));
    const dx = targetPose.x + targetPose.width / 2 - view.width / 2;
    const dy = targetPose.y + targetPose.height / 2 - view.height / 2;
    const opacity = t > 0 ? 1 : 0;
    const tipScale = 3.4 / Math.max(targetPose.width, targetPose.height);
    const split = 6.8 * smooth(interval(head, 0, .48)) * (1 - tail);
    const trail = radialTrail(view, dx, dy, head, tail,
      targetPose.width * tipScale, targetPose.height * tipScale, opacity * (1 - tail), split);
    const width = targetPose.width * head, height = targetPose.height * head;
    return {
      x: trail.x2 - width / 2, y: trail.y2 - height / 2,
      width, height, angle: 0, opacity, trail
    };
  }

  // Stars are already at different depths when the grid lights up. They share
  // a camera acceleration, so the scattered points stretch into streaks together.
  const fraction = n => n - Math.floor(n);
  const stars = Array.from({length: 440}, (_, i) => {
    const seed = multiplier => fraction((i + 1) * multiplier);
    const angle = i * Math.PI * (3 - Math.sqrt(5)) + .19 * Math.sin(i * 7.13);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const edge = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      dx: dx / edge, dy: dy / edge, phase: seed(.754877666),
      period: 525 + 360 * seed(.569840291), exposure: .11 + .12 * seed(.6823278),
      size: .85 + 2.45 * seed(.414213562), intensity: .71 + .29 * seed(.324717957),
      tone: Math.floor(3 * seed(.732050808))
    };
  });
  const warpRayCount = stars.length;

  function starRadius(phase) {
    return .012 + 1.90 * phase / (2.6 - 1.6 * phase);
  }

  function warpRay(view, index, elapsedMs) {
    if (view.portrait && index >= 232) return null;
    const envelope = smooth(interval(elapsedMs, 120, 235))
      * (1 - smooth(interval(elapsedMs, arrivalDuration * .80, arrivalDuration)));
    if (envelope === 0) return null;
    const star = stars[index];
    const sinceLaunch = Math.max(0, elapsedMs - 205);
    const ramp = Math.min(sinceLaunch, 260);
    const travel = ramp * ramp / 520 + (sinceLaunch - ramp);
    const phase = fraction(star.phase + travel / star.period);
    const head = starRadius(phase);
    // Sample an earlier position of the same star. Exposure opens during the
    // jump, and perspective gives the outer streaks their extra length.
    const shutter = mix(.0004, star.exposure, smooth(ramp / 260)) * Math.min(1, phase / .34);
    const tail = starRadius(Math.max(0, phase - shutter));
    if (tail >= 1.01 || phase === 0) return null;
    const opacity = envelope * star.intensity * (.36 + .64 * clamp(head))
      * smooth(interval(phase, 0, .035));
    const poster = view.scattered[index % view.scattered.length];
    const scale = star.size / Math.max(poster.width, poster.height);
    const ray = radialTrail(view, view.width / 2 * star.dx, view.height / 2 * star.dy,
      head, tail, poster.width * scale, poster.height * scale, opacity);
    ray.tone = star.tone;
    return ray;
  }

  function frame(view, progress) {
    const {width:w, height:h, portrait} = view;
    const centered = Math.min(w * (portrait ? .86 : .68), h * 1.75, 910);
    const centeredH = centered * logoHeight / logoWidth;
    const shift = smooth(interval(progress, .74, .875));
    // Smaller landscape phones share the two-column reading layout with desktop.
    const dockWidth = Math.min(w * (portrait ? .48 : .41), h * (portrait ? .65 : 1.48), 620);
    const dockHeight = dockWidth * logoHeight / logoWidth;
    const inset = Math.min(Math.max(w * .045, 16), 80);
    const logo = {
      x:mix((w - centered) / 2, inset, shift),
      y:mix((h - centeredH) / 2, portrait ? h * .26 - dockHeight : (h - dockHeight) / 2, shift),
      width:mix(centered, dockWidth, shift), height:mix(centeredH, dockHeight, shift)
    };
    const zoom = smooth(interval(progress, .34, .642));
    const scale = Math.exp(-Math.log(Math.max(w,h,1)) * zoom);
    const pixel = {x:logo.x + logo.width * focus.x, y:logo.y + logo.height * focus.y};
    const anchorX = mix(w / 2, pixel.x, zoom), anchorY = mix(h / 2, pixel.y, zoom);
    return {logo, pixel, zoom, camera:{scale, x:anchorX - scale * w / 2, y:anchorY - scale * h / 2},
      gridOpacity:1 - smooth(interval(progress, .335, .44)),
      logoOpacity:smooth(interval(progress, .642, .665)), copyProgress:interval(progress,.805,.965),
      interfaceVisible:progress >= .968};
  }

  window.IRI_INTRO_GEOMETRY = {layout, pose, arrival, arrivalDuration, warpRay, warpRayCount, frame, focus, wallStop};
})();
