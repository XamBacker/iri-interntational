(() => {
  const {IRI_REGION_WORLD: world, IRI_GLOBE_PLACES: places} = window;
  const rad = Math.PI / 180;
  const width = 400, height = 260;
  const margin = 16;
  const nearbyDepth = Math.cos(45 * rad);
  const detailTolerance = .16;
  const institutes = new Set(window.IRI_CONTENT.ru.roadmap.practices.map(place => place.id));
  const pilotContext = ['RUS', 'GEO', 'TUR', 'ARM', 'AZE'];
  const mapStyle = `
      .region-map-outline, .region-map-pin circle {
        stroke: currentColor;
        stroke-width: 1;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .region-map-outline { stroke-opacity: .83; }
      .region-map-local .region-map-outline { stroke-opacity: .64; }
      .region-map-stripe { fill: none; stroke: currentColor; stroke-opacity: .48; stroke-width: 1; }
      .region-map-dot { fill: currentColor; opacity: .58; }
      .region-map-pin circle:first-child { fill: none; }
      .region-map-pin .region-map-dot { opacity: 1; }`;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  // Flatten the detailed boundaries around the same fly-to centre as the globe.
  // Distances from that centre remain proportional across the map.
  function projection([longitude, latitude]) {
    const centerLat = latitude * rad;
    const sinCenter = Math.sin(centerLat), cosCenter = Math.cos(centerLat);
    return ([lon, lat]) => {
      const lambda = (lon - longitude) * rad, phi = lat * rad;
      const cosLat = Math.cos(phi), sinLat = Math.sin(phi);
      const x = cosLat * Math.sin(lambda);
      const y = sinCenter * cosLat * Math.cos(lambda) - cosCenter * sinLat;
      const depth = sinCenter * sinLat + cosCenter * cosLat * Math.cos(lambda);
      const distance = Math.hypot(x, y);
      const scale = distance < 1e-10 ? 1 : Math.atan2(distance, depth) / distance;
      return {x: x * scale, y: y * scale, depth};
    };
  }

  function feature(code, project, localOnly) {
    if (!world[code]) throw new Error(`Missing detailed boundary: ${code}`);
    const polygons = world[code].map(rings => rings.map(ring => ring.map(project)));
    // Keep overseas territories outside the same local hemisphere used to
    // frame a fly-to. Polygons and interior holes otherwise stay intact.
    const local = localOnly ? polygons.filter(([ring]) => ring.some(vertex => vertex.depth >= nearbyDepth)) : polygons;
    return {code, polygons: local.length ? local : polygons};
  }

  function bounds(features) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const {polygons} of features) {
      for (const [ring] of polygons) {
        for (const {x, y} of ring) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
    }
    return {left, right, top, bottom};
  }

  const format = value => Number(value.toFixed(2));
  const point = ([x, y]) => `${format(x)} ${format(y)}`;

  function distanceToSegment([x, y], [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const projection = lengthSq ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSq)) : 0;
    return (x - ax - projection * dx) ** 2 + (y - ay - projection * dy) ** 2;
  }

  // Simplify after projection: the same subpixel tolerance adapts to both
  // continent-sized maps and Singapore's local coastline.
  function simplify(points) {
    if (points.length <= 2) return points;
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const ranges = [[0, points.length - 1]];
    while (ranges.length) {
      const [first, last] = ranges.pop();
      let split = first, largest = detailTolerance ** 2;
      for (let index = first + 1; index < last; index++) {
        const distance = distanceToSegment(points[index], points[first], points[last]);
        if (distance > largest) {
          split = index;
          largest = distance;
        }
      }
      if (split === first) continue;
      keep[split] = 1;
      ranges.push([first, split], [split, last]);
    }
    return points.filter((_, index) => keep[index]);
  }

  function simplifyRing(points) {
    const first = points[0];
    const last = points.at(-1);
    const ring = last[0] === first[0] && last[1] === first[1] ? points.slice(0, -1) : points;
    if (ring.length <= 3) return ring;
    let split = 1, largest = 0;
    for (let index = 1; index < ring.length; index++) {
      const [x, y] = ring[index];
      const distance = (x - first[0]) ** 2 + (y - first[1]) ** 2;
      if (distance > largest) {
        split = index;
        largest = distance;
      }
    }
    const firstRun = simplify(ring.slice(0, split + 1));
    const secondRun = simplify([...ring.slice(split), first]);
    const result = [...firstRun, ...secondRun.slice(1, -1)];
    return result.length >= 3 ? result : ring;
  }

  function line(points) {
    return points.map((coords, index) => (index ? 'L' : 'M') + point(coords)).join('');
  }

  function ringOutline(points) {
    return line(simplifyRing(points)) + 'Z';
  }

  // The pilot is a local view of several very large rings. Skip off-screen
  // edges without closing the remaining runs, so they show no artificial borders.
  function pilotOutline(points) {
    function outside([x, y]) {
      return (x < 0 ? 1 : x > width ? 2 : 0) | (y < 0 ? 4 : y > height ? 8 : 0);
    }

    const runs = [];
    let run = [];
    for (let index = 0; index < points.length; index++) {
      const start = points[index];
      const end = points[(index + 1) % points.length];
      if (outside(start) & outside(end)) {
        if (run.length) runs.push(run);
        run = [];
        continue;
      }
      if (!run.length) run.push(start);
      run.push(end);
    }
    if (run.length) runs.push(run);
    return runs.map(run => line(simplify(run))).join('');
  }

  function path(polygons, {x: centerX, y: centerY, factor}, outline) {
    return polygons.flatMap(rings => rings.map(ring => outline(ring.map(({x, y}) =>
      [width / 2 + (x - centerX) * factor, height / 2 + (y - centerY) * factor]
    )))).join('');
  }

  function render(id, label = id) {
    const place = places[id];
    if (!place) throw new Error(`Missing globe destination: ${id}`);
    const project = projection(place.center);
    const pilot = place.countries.length === 0;
    const countries = pilot ? pilotContext : place.countries;
    const atlas = countries.map(code => feature(code, project, !pilot));
    let view = {x: -.031, y: .001, factor: height / .115};
    if (!pilot) {
      const {left, right, top, bottom} = bounds(atlas);
      view = {
        x: (left + right) / 2, y: (top + bottom) / 2,
        factor: Math.min((width - 2 * margin) / (right - left), (height - 2 * margin) / (bottom - top))
      };
    }
    const pattern = `region-map-${id}-ink`;
    const marker = `region-map-${id}-extent`;
    const institute = institutes.has(id);
    const patternArt = institute ? '<circle cx="4" cy="4" r="1" class="region-map-dot"/>' :
      '<path d="M-2 2L2-2M0 8L8 0M6 10L10 6" class="region-map-stripe"/>';
    const defs = pilot ? `<radialGradient id="${marker}" cx=".5" cy=".5" r=".5">
        <stop offset=".62" stop-color="white"/><stop offset="1" stop-color="black"/>
      </radialGradient>
      <mask id="${pattern}"><ellipse cx="${width / 2}" cy="${height / 2}" rx="${width / 2}" ry="${height / 2}" fill="url(#${marker})"/></mask>` :
      `<pattern id="${pattern}" width="8" height="8" patternUnits="userSpaceOnUse">${patternArt}</pattern>`;
    const outlines = atlas.flatMap(({code, polygons}) => {
      const data = path(polygons, view, pilot ? pilotOutline : ringOutline);
      return data ? [`<path class="region-map-outline" data-country="${code}" d="${data}" fill="${pilot ? 'none' : `url(#${pattern})`}" fill-rule="evenodd"/>`] : [];
    }).join('\n      ');
    const x = (width / 2 - view.x * view.factor).toFixed(2);
    const y = (height / 2 - view.y * view.factor).toFixed(2);
    return `<svg class="region-map" data-region-map="${id}" viewBox="0 0 ${width} ${height}" color="#d0f254" role="img" aria-label="${escape(label)}" xmlns="http://www.w3.org/2000/svg">
      <metadata>Natural Earth 1:10m Admin 0 Countries v5.1.1</metadata>
      <style>${mapStyle}</style>
      <defs>${defs}</defs>
      <g${pilot ? ` class="region-map-local" mask="url(#${pattern})"` : ''}>${outlines}</g>
      ${pilot ? `<g class="region-map-pin" transform="translate(${x} ${y})"><circle r="8"/><circle r="3" class="region-map-dot"/></g>` : ''}
    </svg>`.replace(/[ \t]+$/gm, '');
  }

  window.IRI_REGION_MAP = {render};
})();
