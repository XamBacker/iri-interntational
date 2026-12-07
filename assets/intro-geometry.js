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
    [280, 840], [940, 790], [465, 855], [1340, 775], [1540, 835],
    [665, 800], [1110, 845], [795, 780], [1230, 805]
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
    // Normalised perspective takes the needle from a point at the vanishing
    // point to its exact poster centre. Only the tail moves after the head lands.
    const landing = .64;
    const flight = interval(t, 0, landing);
    const head = flight / mix(3.2, 1, flight);
    const retraction = smooth(interval(t, landing, .965));
    const tail = mix(.14 * head, 1, retraction);
    const dx = targetPose.x + targetPose.width / 2 - view.width / 2;
    const dy = targetPose.y + targetPose.height / 2 - view.height / 2;
    const opacity = smooth(interval(t, 0, .13));
    const tipScale = 2.7 / Math.max(targetPose.width, targetPose.height);
    const split = 5.2 * smooth(interval(head, 0, .70)) * (1 - retraction);
    const trail = radialTrail(view, dx, dy, head, tail,
      targetPose.width * tipScale, targetPose.height * tipScale, opacity * (1 - retraction), split);
    const width = mix(trail.frontWidth, targetPose.width, retraction);
    const height = mix(trail.frontHeight, targetPose.height, retraction);
    return {
      x: trail.x2 - width / 2, y: trail.y2 - height / 2,
      width, height, angle: 0, opacity, cover: retraction, trail
    };
  }

  // Populate different depths and angles once. Refresh and resize preserve each
  // star's flight; no per-frame random numbers or jumps in its heading.
  const fraction = n => n - Math.floor(n);
  const stars = Array.from({length: 56}, (_, i) => {
    const angle = i * Math.PI * (3 - Math.sqrt(5)) + .29;
    return {
      dx: Math.cos(angle), dy: Math.sin(angle), phase: fraction(i * .754877666 + .17),
      period: 540 + 365 * fraction(i * .569840291 + .47),
      far: 3.6 + 13.5 * fraction(i * .618033989 + .31) ** 3,
      exposure: .42 + .23 * fraction(i * .6823278 + .32),
      intensity: .58 + .42 * fraction(i * .414213562 + .23)
    };
  });
  const warpRayCount = stars.length;

  function warpRay(view, index, elapsedMs) {
    const envelope = smooth(interval(elapsedMs, 180, 650))
      * (1 - smooth(interval(elapsedMs, 1350, arrivalDuration - 160)));
    if (envelope === 0) return null;
    const star = stars[index];
    const age = elapsedMs - 180 - 610 * star.phase;
    if (age <= 0) return null;
    const cycle = fraction(age / star.period);
    const depth = mix(star.far, .4, cycle);
    // During one exposure, a close star travels farther across the screen than
    // a distant one. Both projected ends pass beyond the frame before recycling.
    const head = 1.65 * (1 / depth - 1 / star.far);
    const tail = 1.65 * (1 / Math.min(star.far, depth + star.exposure) - 1 / star.far);
    const edge = Math.min(view.width / (2 * Math.abs(star.dx)), view.height / (2 * Math.abs(star.dy)));
    const proximity = clamp(head);
    const opacity = envelope * star.intensity * (.09 + .24 * proximity)
      * smooth(interval(cycle, 0, .07));
    const poster = view.scattered[index % view.scattered.length];
    const sectionScale = (.55 + .0027 * Math.min(view.width, view.height)) * star.intensity
      / Math.max(poster.width, poster.height);
    return radialTrail(view, edge * star.dx, edge * star.dy, head, tail,
      poster.width * sectionScale, poster.height * sectionScale, opacity);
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
