/* Geometry uses CSS pixels. The camera acts on the fully assembled field. */
(() => {
  'use strict';
  const {clamp, mix, tileLayout} = window.IRI_GEOMETRY;
  const smooth = t => t * t * (3 - 2 * t);
  const interval = (n, start, end) => clamp((n - start) / (end - start));
  const logoWidth = 228, logoHeight = 80;
  const focus = {x:94 / logoWidth, y:40 / logoHeight}; // In the stem of the middle Р.
  const wallStop = .31;
  function layout(items, width, height) {
    const portrait = width < 761 && width / height < 1.2 && !(height <= 500 && width >= height);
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
    const focalLength = Math.max(width, height);
    const planes = tiles.map((tile, i) => {
      // Interleave near and far neighbours in every row, including after a resize.
      const depthRank = (i * .38196601125 + .24) % 1;
      const distance = focalLength / mix(1 / .70, 1 / 2.50, depthRank);
      // Back-project the four tile corners. These positions and physical sizes
      // stay fixed in space throughout the shot. At the wall camera they tile exactly.
      const compensation = distance / focalLength;
      return {
        x:(tile.x + tile.width / 2 - width / 2) * compensation,
        y:(tile.y + tile.height / 2 - height / 2) * compensation,
        width:tile.width * compensation, height:tile.height * compensation,
        distance, depthRank, layer:-1 - Math.round(depthRank * 10000)
      };
    });
    return {width, height, portrait, tiles, planes, focalLength};
  }

  function posterCamera(view, progress) {
    const travel = smooth(1 - interval(progress, 0, wallStop));
    // Open the field of view as the eye moves forward. Near faces still grow,
    // while distant faces recede. A small lateral arc also separates central tiles.
    const z = .54 * view.focalLength * travel;
    const lens = view.focalLength - z / 1.10;
    const x = view.width * (.048 * travel + .018 * Math.sin(Math.PI * travel));
    const y = -view.height * .028 * travel;
    const gridDistance = view.focalLength * 4;
    const gridProjection = lens / (gridDistance - z);
    const gridScale = gridProjection * gridDistance / view.focalLength;
    return {travel, z, lens, x, y, gridScale,
      gridX:view.width / 2 * (1 - gridScale) - x * gridProjection,
      gridY:view.height / 2 * (1 - gridScale) - y * gridProjection};
  }

  function pose(view, index, progress, appearance = 1, camera = posterCamera(view, progress)) {
    const plane = view.planes[index], tile = view.tiles[index];
    if (camera.travel === 0) return {...tile, scale:1, layer:plane.layer, opacity:1, shade:0};
    const projection = camera.lens / (plane.distance - camera.z);
    const width = plane.width * projection, height = plane.height * projection;
    return {
      x:view.width / 2 + (plane.x - camera.x) * projection - width / 2,
      y:view.height / 2 + (plane.y - camera.y) * projection - height / 2,
      width, height, scale:width / tile.width, layer:plane.layer,
      opacity:mix(1, clamp(appearance), camera.travel),
      shade:.24 * plane.depthRank * camera.travel
    };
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

  const arrivalAtMark = 2750, arrivalAtWall = 4370, openingDuration = 6080;

  // The geographic camera arrives at the very same centered mark that the
  // scroll sequence uses. From there we travel its existing scale curve backwards.
  function opening(view, elapsedMs) {
    const {moscow} = window.IRI_GLOBE;
    const {width, height} = view;
    const centeredProgress = .665;
    const centeredWidth = frame(view, centeredProgress).logo.width;
    const startingRadius = Math.min(width, height) * .39;
    const finalRadius = centeredWidth * 6;
    const turn = smooth(interval(elapsedMs, 0, 2110));
    const zoom = smooth(interval(elapsedMs, 350, arrivalAtMark));
    const radius = startingRadius * Math.exp(Math.log(finalRadius / startingRadius) * zoom);
    const globe = {
      x:width / 2, y:height / 2, width, height, radius,
      lon:mix(-57, moscow.lon, turn), lat:mix(13, moscow.lat, turn),
      opacity:1 - smooth(interval(elapsedMs, 2040, arrivalAtMark))
    };
    const markWidth = centeredWidth * radius / finalRadius;
    const markOpacity = smooth(interval(elapsedMs, 510, 1100));

    let reverseProgress = null, posterProgress = wallStop;
    if (elapsedMs >= arrivalAtWall) {
      posterProgress = wallStop * (1 - interval(elapsedMs, arrivalAtWall, openingDuration));
      reverseProgress = posterProgress;
    } else if (elapsedMs >= arrivalAtMark) {
      reverseProgress = mix(centeredProgress, wallStop, interval(elapsedMs, arrivalAtMark, arrivalAtWall));
    }
    return {globe, markWidth, markOpacity, reverseProgress, posterProgress};
  }

  window.IRI_INTRO_GEOMETRY = {layout, pose, posterCamera, frame, focus, wallStop, opening, openingDuration};
})();
