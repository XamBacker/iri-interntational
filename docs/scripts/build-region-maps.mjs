import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/build-region-maps.mjs <Natural Earth 1:10m Admin 0 GeoJSON>');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const geo = JSON.parse(fs.readFileSync(source, 'utf8'));
if (geo.type !== 'FeatureCollection' || !Array.isArray(geo.features)) {
  throw new Error('Expected the Natural Earth Admin 0 Countries GeoJSON FeatureCollection.');
}

const countries = Object.fromEntries(geo.features
  .filter(({geometry, properties}) => properties?.ADM0_A3 && ['Polygon', 'MultiPolygon'].includes(geometry?.type))
  .map(({geometry, properties}) => [
    properties.ADM0_A3, geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  ]));
const context = vm.createContext({window: {IRI_REGION_WORLD: countries}});
for (const file of ['assets/content.js', 'assets/world.js', 'scripts/region-map.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename: file});
}

const {IRI_CONTENT, IRI_REGION_MAP} = context.window;
const {pilot, markets, practices} = IRI_CONTENT.ru.roadmap;
const maps = [...pilot, ...markets, ...practices].map(({id}) => [id, IRI_REGION_MAP.render(id)]);
const output = path.join(root, 'assets', 'region-maps');
fs.mkdirSync(output, {recursive: true});
for (const [id, svg] of maps) fs.writeFileSync(path.join(output, id + '.svg'), svg + '\n');
console.log(`Built ${maps.length} regional SVG maps.`);
