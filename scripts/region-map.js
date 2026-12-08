(() => {
  const {IRI_WORLD: world, IRI_GLOBE_PLACES: places} = window;
  const rad = Math.PI / 180;
  const width = 400, height = 260;
  const margin = 16;
  const nearbyDepth = Math.cos(45 * rad);
  const institutes = new Set(window.IRI_CONTENT.ru.roadmap.practices.map(place => place.id));
  const pilotContext = ['RUS', 'GEO', 'TUR', 'ARM', 'AZE'];
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  // Flatten the same globe vectors around the fly-to centre. Distances from
  // that centre remain proportional even for Canada and the European Union.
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

  function path(polygons, {x: centerX, y: centerY, factor}) {
    const format = val => Number(val.toFixed(2));
    return polygons.flatMap(rings => rings.map(ring => ring.map(({x, y}, index) =>
      `${index ? 'L' : 'M'}${format(width / 2 + (x - centerX) * factor)} ${format(height / 2 + (y - centerY) * factor)}`
    ).join('') + 'Z')).join('');
  }

  function render(id, label) {
    const place = places[id];
    if (!place) throw new Error(`Missing globe destination: ${id}`);
    const project = projection(place.center);
    const pilot = place.countries.length === 0;
    const atlas = (pilot ? pilotContext : place.countries).map(code => feature(code, project, !pilot));
    const {left, right, top, bottom} = bounds(atlas);
    const view = pilot ? {x: -.031, y: .001, factor: height / .115} : {
      x: (left + right) / 2, y: (top + bottom) / 2,
      factor: Math.min((width - 2 * margin) / (right - left), (height - 2 * margin) / (bottom - top))
    };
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
    const outlines = atlas.map(({code, polygons}) =>
      `<path class="region-map-outline" data-country="${code}" d="${path(polygons, view)}" fill="${pilot ? 'none' : `url(#${pattern})`}" fill-rule="evenodd"/>`
    ).join('\n      ');
    const x = (width / 2 - view.x * view.factor).toFixed(2);
    const y = (height / 2 - view.y * view.factor).toFixed(2);
    return `<svg class="region-map" data-region-map="${id}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}" xmlns="http://www.w3.org/2000/svg">
      <defs>${defs}</defs>
      <g${pilot ? ` class="region-map-local" mask="url(#${pattern})"` : ''}>${outlines}</g>
      ${pilot ? `<g class="region-map-pin" transform="translate(${x} ${y})"><circle r="8"/><circle r="3" class="region-map-dot"/></g>` : ''}
    </svg>`.replace(/[ \t]+$/gm, '');
  }

  window.IRI_REGION_MAP = {render};
})();
