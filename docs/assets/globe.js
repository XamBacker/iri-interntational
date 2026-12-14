/* Orthographic view of the local country atlas. All angles in the public data are degrees. */
(() => {
  'use strict';
  const rad = Math.PI / 180;
  const tau = Math.PI * 2;
  const atlasWidth = 3072, atlasHeight = atlasWidth / 2;
  const globeRadiusFraction = .432;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const wrap = degrees => ((degrees + 180) % 360 + 360) % 360 - 180;

  // All three layers share the same phosphor. Symbols describe the meaning;
  // the neutral land and coast use darker tones of the same ink.
  const accent = '#d0f254';
  const dark = [18, 20, 16];
  const green = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16));
  const tones = Array.from({length: 256}, (_, value) => green.map((channel, i) =>
    Math.round(dark[i] + (channel - dark[i]) * value / 255)));
  const zoneStyles = {
    markets: {id: 1, pattern: 'lines', spacing: 5, radius: .65},
    practices: {id: 2, pattern: 'dots', spacing: 6, radius: 1.25}
  };
  const zones = [null, zoneStyles.markets, zoneStyles.practices];

  function zoneCoverage(zone, x, y, feather) {
    const nearest = coordinate => Math.abs(coordinate - zone.spacing * Math.round(coordinate / zone.spacing));
    const distance = zone.pattern === 'dots'
      ? Math.sqrt(nearest(x) ** 2 + nearest(y) ** 2)
      : nearest((x + y) * Math.SQRT1_2);
    return clamp((zone.radius + feather - distance) / (2 * feather), 0, 1);
  }

  function vector([lon, lat]) {
    const latitude = lat * rad, longitude = lon * rad;
    return [Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude), Math.cos(latitude) * Math.cos(longitude)];
  }

  function journey(start, end) {
    const a = vector(start), b = vector(end);
    const dot = clamp(a.reduce((sum, coordinate, i) => sum + coordinate * b[i], 0), -1, 1);
    const angle = Math.acos(dot);
    let tangent = b.map((v, i) => v - dot * a[i]);
    if (Math.hypot(...tangent) < 1e-8) tangent = [Math.cos(start[0] * rad), 0, -Math.sin(start[0] * rad)];
    const norm = Math.hypot(...tangent);
    return progress => {
      if (progress >= 1) return end.slice();
      const v = a.map((n, i) => n * Math.cos(angle * progress) + tangent[i] / norm * Math.sin(angle * progress));
      return [Math.atan2(v[0], v[2]) / rad, Math.asin(clamp(v[1], -1, 1)) / rad];
    };
  }

  // Unwrap each geographic ring before drawing copies on either side of the date line.
  function drawPolygon(ctx, rings) {
    const path = new Path2D();
    for (const ring of rings) {
      if (!ring.length) continue;
      let lon = ring[0][0], previous = lon;
      const unwrapped = ring.map(([x, y]) => {
        lon += wrap(x - previous); previous = x;
        return [(lon + 180) * atlasWidth / 360, (90 - y) * atlasHeight / 180];
      });
      // A ring winding once around a pole closes along the edge of a cylindrical map.
      const first = unwrapped[0], last = unwrapped[unwrapped.length - 1];
      if (Math.abs(last[0] - first[0]) > atlasWidth * .9) {
        const edge = ring.reduce((sum, point) => sum + point[1], 0) < 0 ? atlasHeight : 0;
        unwrapped.push([last[0], edge], [first[0], edge]);
      }
      let minX = Infinity, maxX = -Infinity;
      for (const p of unwrapped) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); }
      for (let offset = Math.ceil(-maxX / atlasWidth); offset <= Math.floor((atlasWidth - minX) / atlasWidth); offset++) {
        const dx = offset * atlasWidth;
        path.moveTo(first[0] + dx, first[1]);
        for (let i = 1; i < unwrapped.length; i++) path.lineTo(unwrapped[i][0] + dx, unwrapped[i][1]);
        path.closePath();
      }
    }
    ctx.fill(path, 'evenodd');
  }

  let cachedAtlas;
  function worldAtlas() {
    if (cachedAtlas) return cachedAtlas;
    const bitmap = document.createElement('canvas');
    bitmap.width = atlasWidth; bitmap.height = atlasHeight;
    const ctx = bitmap.getContext('2d', {willReadFrequently: true});
    const codes = Object.keys(window.IRI_WORLD);
    const index = new Map(codes.map((code, i) => [code, i + 1]));
    // Distinct RGB keys prevent antialiasing between borders from inventing a third country.
    const keys = new Map();
    for (const code of codes) {
      const id = index.get(code);
      const r = (id % 7) * 36 + 12, g = (Math.floor(id / 7) % 7) * 36 + 12, b = Math.floor(id / 49) * 36 + 12;
      keys.set((r << 16) | (g << 8) | b, id);
      ctx.fillStyle = 'rgb(' + [r, g, b].join(',') + ')';
      for (const polygon of window.IRI_WORLD[code]) drawPolygon(ctx, polygon);
    }
    const pixels = ctx.getImageData(0, 0, atlasWidth, atlasHeight).data;
    const cells = new Uint16Array(atlasWidth * atlasHeight);
    const mixed = [];
    for (let i = 0; i < cells.length; i++) {
      const k = i * 4;
      if (pixels[k + 3] < 100) continue;
      cells[i] = keys.get((pixels[k] << 16) | (pixels[k + 1] << 8) | pixels[k + 2]) || 0;
      if (!cells[i]) mixed.push(i);
    }
    for (const i of mixed) cells[i] = cells[i - 1] || cells[i + 1] || cells[i - atlasWidth] || cells[i + atlasWidth] || 0;
    bitmap.width = bitmap.height = 1;

    function sample(lon, lat) {
      const x = Math.floor((wrap(lon) + 180) / 360 * atlasWidth) % atlasWidth;
      const y = clamp(Math.floor((90 - lat) / 180 * atlasHeight), 0, atlasHeight - 1);
      return cells[y * atlasWidth + x];
    }
    cachedAtlas = {cells, index, sample};
    return cachedAtlas;
  }

  let cachedGrid;
  function graticule() {
    if (cachedGrid) return cachedGrid;
    const grid = [];
    for (let lon = -180; lon < 180; lon += 30) {
      const line = [];
      for (let lat = -90; lat <= 90; lat += 2) line.push(...vector([lon, lat]));
      grid.push(line);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const line = [];
      for (let lon = -180; lon <= 180; lon += 2) line.push(...vector([lon, lat]));
      grid.push(line);
    }
    return cachedGrid = grid;
  }

  // Lookup tables keep the per-pixel inverse projection light during a fly-to.
  const steps = 4096;
  const atan = Float32Array.from({length: steps + 1}, (_, i) => Math.atan(i / steps));
  const latitudeRow = Uint16Array.from({length: steps * 2 + 1}, (_, i) =>
    clamp(Math.floor((.5 - Math.asin((i - steps) / steps) / Math.PI) * atlasHeight), 0, atlasHeight - 1));
  function longitudeAngle(x, z) {
    const ax = Math.abs(x), az = Math.abs(z);
    const angle = az >= ax ? atan[Math.round(ax / (az || 1) * steps)] : Math.PI / 2 - atan[Math.round(az / ax * steps)];
    const right = z < 0 ? Math.PI - angle : angle;
    return x < 0 ? -right : right;
  }

  function cameraAxes(lon, lat) {
    return [Math.cos(lon * rad), Math.sin(lon * rad), Math.cos(lat * rad), Math.sin(lat * rad)];
  }

  function project(v, [co, so, cl, sl], radius, cx, cy) {
    const front = so * v[0] + co * v[2];
    return [cx + (co * v[0] - so * v[2]) * radius, cy - (cl * v[1] - sl * front) * radius, cl * front + sl * v[1]];
  }

  // Both renderers clip their geography to the near hemisphere after drawing the ocean.
  function drawOcean(ctx, cx, cy, radius, [co, so, cl, sl]) {
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, tau);
    const ocean = ctx.createRadialGradient(cx - radius * .22, cy - radius * .25, 0, cx, cy, radius);
    ocean.addColorStop(0, '#1a1d16'); ocean.addColorStop(.78, '#131610'); ocean.addColorStop(1, '#0d100c');
    ctx.fillStyle = ocean; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = '#323a26'; ctx.lineWidth = .65;
    ctx.beginPath();
    for (const line of graticule()) {
      let connected = false;
      for (let i = 0; i < line.length; i += 3) {
        const front = so * line[i] + co * line[i + 2];
        if (cl * front + sl * line[i + 1] < 0) { connected = false; continue; }
        const x = cx + (co * line[i] - so * line[i + 2]) * radius, y = cy - (cl * line[i + 1] - sl * front) * radius;
        if (connected) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        connected = true;
      }
    }
    ctx.stroke();
  }

  function drawRim(ctx, cx, cy, radius) {
    ctx.strokeStyle = '#aabb54'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, tau); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const a = i * tau / 36, length = i % 9 === 0 ? 6 : (i % 3 === 0 ? 4 : 1.7);
      ctx.moveTo(cx + (radius + 1) * Math.cos(a), cy + (radius + 1) * Math.sin(a));
      ctx.lineTo(cx + (radius + length) * Math.cos(a), cy + (radius + length) * Math.sin(a));
    }
    ctx.strokeStyle = '#78843d'; ctx.lineWidth = .8; ctx.stroke();
  }

  const moscow = Object.freeze({lon:37.6173, lat:55.7558});
  const moscowVector = vector([moscow.lon, moscow.lat]);
  let introCountries;
  function openingCountries() {
    if (introCountries) return introCountries;
    const groups = new Map();
    const roadmap = window.IRI_CONTENT?.ru.roadmap;
    if (roadmap) {
      for (const group of ['markets', 'practices']) {
        for (const {id} of roadmap[group]) {
          for (const code of window.IRI_GLOBE_PLACES[id].countries) {
            if (!groups.has(code)) groups.set(code, zoneStyles[group]);
          }
        }
      }
    }
    introCountries = Object.entries(window.IRI_WORLD).map(([code, polygons]) => ({
      zone: groups.get(code),
      rings: polygons.flat().map(ring => {
        const xyz = new Float32Array(ring.length * 3);
        ring.forEach((point, i) => xyz.set(vector(point), i * 3));
        return {xyz, screen: new Float32Array(xyz.length)};
      })
    }));
    return introCountries;
  }

  // Clip a geographic ring at the limb. A hidden run follows the circular
  // horizon between its intersections, instead of cutting a chord across land.
  function traceRing(ctx, ring, [co, so, cl, sl], camera) {
    const {x: cx, y: cy, radius, width, height} = camera;
    const {xyz, screen} = ring;
    let first = -1, hidden = false;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = 0; i < xyz.length; i += 3) {
      const front = so * xyz[i] + co * xyz[i + 2];
      const z = cl * front + sl * xyz[i + 1];
      screen[i + 2] = z;
      const x = screen[i] = co * xyz[i] - so * xyz[i + 2];
      const y = screen[i + 1] = sl * front - cl * xyz[i + 1];
      if (z < 0) { hidden = true; continue; }
      if (first < 0) first = i;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    if (first < 0 || (!hidden && (cx + right * radius < -1 || cx + left * radius > width + 1 ||
                                 cy + bottom * radius < -1 || cy + top * radius > height + 1))) return false;
    ctx.moveTo(cx + radius * screen[first], cy + radius * screen[first + 1]);
    let prev = first, exit = 0;
    for (let step = 3; step <= screen.length; step += 3) {
      const i = (first + step) % screen.length, z = screen[i + 2], previousZ = screen[prev + 2];
      if ((previousZ < 0) !== (z < 0)) {
        const t = previousZ / (previousZ - z);
        const angle = Math.atan2(screen[prev + 1] + t * (screen[i + 1] - screen[prev + 1]),
                                 screen[prev] + t * (screen[i] - screen[prev]));
        if (z < 0) {
          ctx.lineTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
          exit = angle;
        } else {
          ctx.arc(cx, cy, radius, exit, angle, Math.sin(angle - exit) < 0);
        }
      }
      if (z >= 0) ctx.lineTo(cx + radius * screen[i], cy + radius * screen[i + 1]);
      prev = i;
    }
    ctx.closePath();
    return true;
  }

  const openingPatterns = new WeakMap();
  function screenPatterns(ctx) {
    const density = Math.max(1, ctx.getTransform?.().a || 1);
    const cached = openingPatterns.get(ctx);
    if (cached?.density === density) return cached;
    const patterns = {density};
    if (ctx.createPattern && typeof document !== 'undefined') {
      for (const zone of Object.values(zoneStyles)) {
        const size = zone.pattern === 'lines' ? zone.spacing * Math.SQRT2 : zone.spacing;
        const tile = document.createElement('canvas');
        tile.width = tile.height = Math.round(size * density);
        const ink = tile.getContext('2d');
        ink.scale(tile.width / size, tile.height / size);
        ink.fillStyle = ink.strokeStyle = accent;
        ink.beginPath();
        if (zone.pattern === 'dots') {
          ink.arc(size / 2, size / 2, zone.radius, 0, tau);
          ink.fill();
        } else {
          ink.lineWidth = 2 * zone.radius;
          for (let i = -1; i <= 1; i++) {
            ink.moveTo((i - 1) * size, size * 2);
            ink.lineTo((i + 2) * size, -size);
          }
          ink.stroke();
        }
        const pattern = ctx.createPattern(tile, 'repeat');
        pattern.setTransform(new DOMMatrix().scale(size / tile.width));
        patterns[zone.pattern] = pattern;
      }
    }
    openingPatterns.set(ctx, patterns);
    return patterns;
  }

  // Project native geographic paths directly into the high-DPI canvas. Unlike
  // the interactive picking mask, this render has no fixed raster resolution.
  function drawIntro(ctx, camera) {
    const {x: cx, y: cy, radius, lon, lat} = camera;
    const axes = cameraAxes(lon, lat);
    const [x, y, depth] = project(moscowVector, axes, radius, cx, cy);
    const point = {x, y, visible: depth > 0};
    if (!window.IRI_WORLD || radius <= 0) return point;
    const patterns = screenPatterns(ctx);
    drawOcean(ctx, cx, cy, radius, axes);
    const land = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    land.addColorStop(0, 'rgb(' + tones[38].join(',') + ')');
    land.addColorStop(1, 'rgb(' + tones[18].join(',') + ')');
    ctx.lineJoin = 'round';
    ctx.lineWidth = .85;
    for (const country of openingCountries()) {
      ctx.beginPath();
      let visible = false;
      for (const ring of country.rings) {
        if (traceRing(ctx, ring, axes, camera)) visible = true;
      }
      if (!visible) continue;
      ctx.fillStyle = land;
      ctx.fill('evenodd');
      const pattern = country.zone && patterns[country.zone.pattern];
      if (pattern) { ctx.fillStyle = pattern; ctx.fill('evenodd'); }
      // Merge neighbouring background land, including contested borders.
      ctx.strokeStyle = country.zone ? '#7c8e36' : land;
      ctx.stroke();
    }
    ctx.restore();
    drawRim(ctx, cx, cy, radius);
    return point;
  }

  // [longitude, latitude, Russian, English]. Sukhum marks the pilot office only.
  // Brussels locates the EU programme. These are city markers, not institutional addresses.
  const cities = {
    abkhazia: [41.02, 43.00, 'Сухум', 'Sukhum'],
    belarus: [27.56, 53.90, 'Минск', 'Minsk'],
    kazakhstan: [71.43, 51.18, 'Астана', 'Astana'],
    uzbekistan: [69.29, 41.31, 'Ташкент', 'Tashkent'],
    kyrgyzstan: [74.58, 42.88, 'Бишкек', 'Bishkek'],
    armenia: [44.51, 40.18, 'Ереван', 'Yerevan'],
    vietnam: [105.85, 21.04, 'Ханой', 'Hanoi'],
    uae: [54.37, 24.47, 'Абу-Даби', 'Abu Dhabi'],
    brazil: [-47.92, -15.78, 'Бразилиа', 'Brasília'],
    kocca: [127.00, 37.57, 'Сеул', 'Seoul'],
    cnc: [2.33, 48.87, 'Париж', 'Paris'],
    media: [4.33, 50.84, 'Брюссель', 'Brussels'],
    bfi: [-.12, 51.50, 'Лондон', 'London'],
    cmf: [-75.70, 45.42, 'Оттава', 'Ottawa'],
    'screen-australia': [149.13, -35.28, 'Канберра', 'Canberra'],
    'cool-japan': [139.75, 35.69, 'Токио', 'Tokyo'],
    imda: [103.85, 1.30, 'Сингапур', 'Singapore']
  };
  const originName = lang => lang === 'en' ? 'Moscow' : 'Москва';
  const cityName = (id, lang) => cities[id][lang === 'en' ? 3 : 2];
  const routeLabel = (id, lang) => originName(lang) + ' → ' + cityName(id, lang);

  // The midpoint of the great-circle arc keeps both ends on the near hemisphere,
  // even when a destination such as Brasília would otherwise hide Moscow.
  function routeView(id) {
    return journey([moscow.lon, moscow.lat], cities[id])(.5);
  }

  function smooth(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Draw a single continuous arc. Labels and card leaders fade with the entire
  // route as either endpoint approaches the horizon or an overlapping card.
  function drawRoute(ctx, id, lang, axes, radius, width, height, opacity, stacked) {
    const cx = width / 2, cy = height / 2;
    const [x0, y0, z0] = project(moscowVector, axes, radius, cx, cy);
    const [x1, y1, z1] = project(vector(cities[id]), axes, radius, cx, cy);
    const margin = stacked ? 4 : width * .27;
    const clearance = Math.min(x0, x1, width - x0, width - x1) - margin;
    const distance = Math.hypot(x1 - x0, y1 - y0);
    const size = clamp(Math.round(width * .026), 12, 15);
    const tagHeight = size + 8;
    const gap = clamp(width * .023, 8, 14);
    const flipped = y0 > y1;
    const dy = Math.abs(y1 - y0);
    const room = Math.min(y0, y1, height - y0, height - y1) - tagHeight - gap;
    opacity *= smooth((Math.min(z0, z1) - .05) / .24) * smooth(clearance / (width * .02))
      * smooth(room / 5) * smooth((distance - 2) / 4);
    if (!opacity) return null;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    // Cap the bow on east-west legs, keeping the arc clear of both labels.
    const limit = dy / 2 + gap * .6;
    ctx.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * .28,
                         (y0 + y1) / 2 - clamp((x1 - x0) * .28, -limit, limit), x1, y1);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#10130df2'; ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#f1f3ea'; ctx.stroke();

    ctx.font = '600 ' + size + 'px Arial, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    function pin(x, y, label, destination) {
      const w = Math.min(Math.ceil(ctx.measureText(label).width) + 14, width - margin * 2 - 2);
      const left = clamp(x - w / 2, margin + 1, width - margin - w - 1);
      const top = destination !== flipped ? y + gap : y - gap - tagHeight;
      const r = Math.min(4.5, distance * .25);
      ctx.beginPath(); ctx.arc(x, y, r, 0, tau);
      ctx.fillStyle = destination ? accent : '#f1f3ea'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#10130d'; ctx.stroke();
      // Fade the labels through the instant their vertical order reverses.
      const labelOpacity = opacity * smooth(dy / 2);
      ctx.globalAlpha = labelOpacity;
      ctx.fillStyle = destination ? accent : '#10130d';
      ctx.fillRect(left, top, w, tagHeight);
      ctx.lineWidth = 1; ctx.strokeStyle = accent;
      ctx.strokeRect(left, top, w, tagHeight);
      ctx.fillStyle = destination ? '#10130d' : '#f1f3ea';
      ctx.fillText(label, left + w / 2, top + tagHeight / 2 + .5, w - 8);
      ctx.globalAlpha = opacity;
      return {x:left + w / 2, y:top + tagHeight / 2, width:w, height:tagHeight,
        opacity:stacked && flipped ? 0 : labelOpacity};
    }
    pin(x0, y0, originName(lang), false);
    const anchor = pin(x1, y1, cityName(id, lang), true);
    ctx.restore();
    return anchor;
  }

  function inspectionScale(place) {
    const axes = cameraAxes(...place.center);
    let minDepth = 1, halfExtent = 0;
    for (const code of place.countries) {
      for (const [outline] of window.IRI_WORLD[code]) {
        for (const vertex of outline) {
          const [x, y, depth] = project(vector(vertex), axes, 1, 0, 0);
          if (depth < .7071) continue; // Exclude distant overseas territories from the local view.
          minDepth = Math.min(minDepth, depth);
          halfExtent = Math.max(halfExtent, Math.abs(x), Math.abs(y));
        }
      }
    }
    const degrees = Math.acos(clamp(minDepth, -1, 1)) / rad;
    const zoom = 1.035 + .785 / (1 + (degrees / 11) ** 2);
    // Keep the representative outline within the central 88% of the shorter viewport side.
    return Math.min(zoom, .44 / (globeRadiusFraction * (halfExtent || 1e-6)));
  }

  function mount(canvas, {getPlaces, onPick, onTrack, reducedMotion}) {
    const ctx = canvas.getContext('2d');
    if (!ctx || !window.IRI_WORLD) return null;
    const places = getPlaces();
    const byId = new Map(places.map(place => [place.id, place]));
    const mostSpecificFirst = places.slice().sort((a, b) => a.countries.length - b.countries.length);
    let atlas, groups, active;
    const mask = document.createElement('canvas');
    const ink = mask.getContext('2d');
    const lang = document.documentElement.lang;
    const stacked = window.matchMedia('(max-width: 640px)');
    const pilot = places.find(place => place.group === 'pilot');
    let world = [-34, 18], scale = .95, selected, flight, leg, pending, pointer, frame = 0;
    const transitScale = .79;
    const inspectionScales = new Map();
    let inView = false, disposed = false, width = 0, height = 0, density = 1;
    let maskSize = 0, maskImage, normals, surfaceIds;
    const globeSize = () => Math.min(width, height) * globeRadiusFraction;
    function visibleRadius() {
      const size = Math.min(width, height);
      // Map the existing inspection range to the viewport, leaving room for rim ticks.
      return Math.max(0, Math.min(size * (.29 + (scale - transitScale) * .17), size * .5 - 7));
    }

    function zoomFor(place) {
      if (!inspectionScales.has(place.id)) inspectionScales.set(place.id, inspectionScale(place));
      return inspectionScales.get(place.id);
    }

    function prepareMask(size) {
      if (size === maskSize) return;
      maskSize = mask.width = mask.height = size;
      maskImage = ink.createImageData(size, size);
      normals = new Float32Array(size * size);
      surfaceIds = new Uint16Array(size * size);
      for (let y = 0; y < size; y++) {
        const ny = 1 - 2 * (y + .5) / size;
        for (let x = 0; x < size; x++) {
          const nx = 2 * (x + .5) / size - 1;
          normals[y * size + x] = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        }
      }
    }
    function paintCountries(radius, cl, sl, moving) {
      const diameter = radius * 2;
      // Discrete tiers preserve the narrow borders at close range and reuse the
      // projection buffers, including during a continuous change of optical scale.
      const tier = scale > 1.48 ? 1.85 : scale > 1.1 ? 1.48 : 1.1;
      const budget = moving ? (tier > 1.5 ? 512 : tier > 1.1 ? 416 : 320) : 760;
      const size = Math.max(32, Math.round(Math.min(2 * globeSize() * density * tier, budget)));
      prepareMask(size);
      const data = maskImage.data;
      const offset = (world[0] * rad / tau + 1.5) * atlasWidth;
      const lonScale = atlasWidth / tau;
      const pixel = diameter / size;
      const edge = Math.max(1, Math.round(.95 / pixel));
      data.fill(0);
      for (let y = 0; y < size; y++) {
        const ny = 1 - 2 * (y + .5) / size;
        for (let x = 0; x < size; x++) {
          const i = y * size + x, nz = normals[i];
          if (!nz) continue;
          const nx = 2 * (x + .5) / size - 1;
          const lat = latitudeRow[clamp(Math.round((ny * cl + nz * sl) * steps) + steps, 0, steps * 2)];
          const col = Math.floor(offset + longitudeAngle(nx, nz * cl - ny * sl) * lonScale) % atlasWidth;
          surfaceIds[i] = atlas.cells[lat * atlasWidth + col];
        }
      }
      const feather = Math.min(.85, pixel / 2);
      const selectedZone = zoneStyles[selected.group];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x, id = surfaceIds[i];
          if (!id) continue;
          const focus = active[id];
          const zone = focus ? selectedZone : zones[groups[id]];
          // Preserve coastlines and the thematic layers. Leave borders between
          // background countries unmarked, without assigning disputed territory.
          const border = x < edge || x >= size - edge || y < edge || y >= size - edge ||
            !surfaceIds[i - edge] || !surfaceIds[i + edge] ||
            !surfaceIds[i - edge * size] || !surfaceIds[i + edge * size] ||
            (zone && (id !== surfaceIds[i - edge] || id !== surfaceIds[i + edge] ||
              id !== surfaceIds[i - edge * size] || id !== surfaceIds[i + edge * size]));
          const base = 18 + 20 * normals[i];
          let intensity = base;
          if (border) {
            intensity = focus ? 255 : zone ? 142 : 81 + 31 * normals[i];
          } else if (zone) {
            const coverage = zoneCoverage(zone, x * pixel, y * pixel, feather);
            intensity = base + (255 - base) * coverage;
          }
          const rgb = tones[Math.round(intensity)];
          const k = i * 4;
          data[k] = rgb[0]; data[k + 1] = rgb[1]; data[k + 2] = rgb[2];
          // Solid land masks the graticule, including the spaces between symbols.
          data[k + 3] = 255;
        }
      }
      ink.putImageData(maskImage, 0, 0);
      ctx.drawImage(mask, width / 2 - radius, height / 2 - radius, diameter, diameter);
    }

    function draw() {
      if (!width || !height || !selected) return;
      if (!atlas) updateHighlight();
      const radius = visibleRadius(), cx = width / 2, cy = height / 2;
      if (!radius) return;
      const axes = cameraAxes(...world), [, , cl, sl] = axes;
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, width, height);
      drawOcean(ctx, cx, cy, radius, axes);
      paintCountries(radius, cl, sl, Boolean(flight || leg || pointer?.dragged));
      ctx.restore();
      drawRim(ctx, cx, cy, radius);
      // A hollow site marker remains visible and selectable on the near side,
      // including while the visitor is reading another profile.
      if (pilot && selected !== pilot) {
        const [px, py, depth] = project(vector(pilot.center), axes, radius, cx, cy);
        if (depth > .03) {
          ctx.beginPath(); ctx.arc(px, py, 5, 0, tau);
          ctx.lineWidth = 3.5; ctx.strokeStyle = '#151810'; ctx.stroke();
          ctx.lineWidth = 1.7; ctx.strokeStyle = accent; ctx.stroke();
        }
      }
      const transition = leg && !flight ? leg.elapsed / leg.duration : 0;
      let opacity = 1 - smooth((transition - .955) / .045);
      if (flight?.previous) {
        const t = flight.elapsed / 180;
        if (t < 1) drawRoute(ctx, flight.previous.id, lang, axes, radius, width, height, 1 - smooth(t), stacked.matches);
        opacity = smooth(t - 1);
      } else if (leg?.arriving) {
        opacity *= smooth(leg.elapsed / 380);
      }
      const city = drawRoute(ctx, selected.id, lang, axes, radius, width, height, opacity, stacked.matches);
      onTrack?.({city, center:{x:cx, y:cy}, radius, transition, stacked:stacked.matches});
    }

    function requestDraw() {
      if (!frame && !disposed && inView && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function advanceLeg(time) {
      if (!leg.point) {
        leg.point = journey(world, leg.to);
        leg.fromScale = scale;
      }
      leg.elapsed += Math.max(0, time - (leg.lastTick ?? time));
      leg.lastTick = time;
      const t = clamp(leg.elapsed / leg.duration, 0, 1), eased = smooth(t);
      world = leg.point(eased);
      // Interpolating log magnification gives equal optical speed per octave.
      const near = Math.log(leg.fromScale) * (1 - eased) + Math.log(leg.toScale) * eased;
      const transit = Math.sin(Math.PI * t) ** 2;
      scale = Math.exp(near + (Math.log(transitScale) - near) * transit);
      if (t === 1) {
        const {id, to, toScale, onArrival} = leg;
        leg = null; world = to.slice(); scale = toScale;
        onArrival?.(id);
        if (leg) leg.arriving = true;
      }
    }
    function tick(time) {
      frame = 0;
      if (flight) {
        flight.elapsed += Math.max(0, time - (flight.lastTick ?? time));
        flight.lastTick = time;
        const t = clamp(flight.elapsed / flight.duration, 0, 1);
        const eased = t * t * (3 - 2 * t);
        world = flight.point(eased);
        scale = flight.fromScale + (flight.toScale - flight.fromScale) * eased - .1 * Math.sin(Math.PI * eased);
        if (t === 1) {
          flight = null;
          if (leg) leg.lastTick = time;
        }
      }
      if (leg && !flight) advanceLeg(time);
      if (disposed) return;
      draw();
      if (flight || leg) requestDraw();
    }
    function updateHighlight() {
      if (!atlas) {
        atlas = worldAtlas();
        groups = new Uint8Array(atlas.index.size + 1);
        active = groups.slice();
        for (const place of mostSpecificFirst) {
          const zone = zoneStyles[place.group];
          if (zone) for (const code of place.countries) groups[atlas.index.get(code)] ||= zone.id;
        }
      }
      active.fill(0);
      for (const code of selected.countries) active[atlas.index.get(code)] = 1;
    }
    function fly(animate, previous) {
      const to = routeView(selected.id), toScale = zoomFor(selected);
      if (!animate || reducedMotion.matches) {
        flight = null; world = to.slice(); scale = toScale;
      } else {
        const point = journey(world, to);
        const a = vector(world), b = vector(to);
        const distance = Math.acos(clamp(a.reduce((sum, n, i) => sum + n * b[i], 0), -1, 1));
        flight = {point, previous, elapsed:0, lastTick:document.hidden ? undefined : performance.now(), duration:700 + distance * 220, fromScale:scale, toScale};
      }
      requestDraw();
    }
    function follow(id) {
      const place = byId.get(id);
      if (disposed || !place) return false;
      if (selected === place) return true;
      selected = place;
      if (atlas) updateHighlight();
      requestDraw();
      return true;
    }
    function select(id, {animate = true} = {}) {
      const previous = selected?.id !== id ? selected : null;
      if (!follow(id)) return;
      stop();
      if (inView) { pending = null; fly(animate, previous); }
      else { flight = null; pending = animate; }
    }
    function travel(id, {duration = 12000, onArrival} = {}) {
      const destination = byId.get(id);
      if (disposed || !destination || !selected || pointer || reducedMotion.matches || !Number.isFinite(duration)) return false;
      leg = {id, to:routeView(id), toScale:zoomFor(destination), duration:Math.max(12000, duration), onArrival,
        elapsed:0, lastTick:!flight && inView && !document.hidden ? performance.now() : undefined};
      requestDraw();
      return true;
    }
    function stop() {
      if (!leg) return;
      leg = null;
      requestDraw();
    }
    function suspend() {
      cancelAnimationFrame(frame); frame = 0;
      if (flight) flight.lastTick = undefined;
      if (leg) leg.lastTick = undefined;
    }
    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width; height = rect.height; density = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(width * density); canvas.height = Math.round(height * density);
      requestDraw();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView && selected && pending !== null && pending !== undefined) {
        const animate = pending; pending = null; fly(animate);
      } else if (inView) requestDraw();
      else suspend();
    }, {threshold: 0});
    io.observe(canvas);
    function motionChange() {
      if (!reducedMotion.matches) return;
      stop();
      if (flight && selected) select(selected.id, {animate: false});
    }
    function visibilityChange() {
      if (document.hidden) suspend(); else requestDraw();
    }
    function local(event) {
      const rect = canvas.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    }
    function pick(x, y) {
      if (!atlas) return;
      const r = visibleRadius(), nx = (x - width / 2) / r, ny = (height / 2 - y) / r;
      if (nx * nx + ny * ny >= 1) return;
      const nz = Math.sqrt(1 - nx * nx - ny * ny);
      const axes = cameraAxes(...world), cl = axes[2], sl = axes[3];
      const lon = world[0] + Math.atan2(nx, cl * nz - sl * ny) / rad;
      const lat = Math.asin(clamp(cl * ny + sl * nz, -1, 1)) / rad;
      if (pilot) {
        const [px, py, depth] = project(vector(pilot.center), axes, r, width / 2, height / 2);
        if (depth > .03 && Math.hypot(x - px, y - py) <= 9) { onPick(pilot.id); return; }
      }
      const id = atlas.sample(lon, lat);
      const hasCountry = place => place.countries.some(code => atlas.index.get(code) === id);
      let match = mostSpecificFirst.find(hasCountry);
      if (!match) {
        let nearest = 12;
        for (const place of mostSpecificFirst) {
          const [px, py, depth] = project(vector(place.center), axes, r, width / 2, height / 2), dist = Math.hypot(px - x, py - y);
          if (depth > .1 && dist < nearest) { nearest = dist; match = place; }
        }
      }
      if (match) onPick(match.id);
    }
    function down(event) {
      if (!event.isPrimary || event.button !== 0 || pointer) return;
      const [x, y] = local(event);
      if (Math.hypot(x - width / 2, y - height / 2) > visibleRadius()) return;
      stop();
      pointer = {id: event.pointerId, x, y, world: world.slice(), dragged: false};
      canvas.setPointerCapture(event.pointerId);
    }
    function move(event) {
      if (pointer?.id !== event.pointerId) return;
      const [x, y] = local(event), dx = x - pointer.x, dy = y - pointer.y;
      if (!pointer.dragged && Math.hypot(dx, dy) < 5) return;
      pointer.dragged = true; flight = null;
      const degreesPerPixel = 60 / visibleRadius();
      world = [wrap(pointer.world[0] - dx * degreesPerPixel), clamp(pointer.world[1] + dy * degreesPerPixel, -88, 88)];
      requestDraw();
    }
    function up(event) {
      if (pointer?.id !== event.pointerId) return;
      const tap = !pointer.dragged && event.type === 'pointerup';
      pointer = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (tap) pick(...local(event));
      requestDraw();
    }
    canvas.style.touchAction = 'pan-y pinch-zoom';
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    document.addEventListener('visibilitychange', visibilityChange);
    reducedMotion.addEventListener('change', motionChange);
    resize();
    return {select, follow, travel, stop, destroy() {
      flight = null; leg = null; disposed = true; cancelAnimationFrame(frame); ro.disconnect(); io.disconnect();
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      document.removeEventListener('visibilitychange', visibilityChange);
      reducedMotion.removeEventListener('change', motionChange);
    }};
  }
  window.IRI_GLOBE = {mount, drawIntro, moscow, routeLabel};
})();
