import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

// Structural and numerical checks only. This script does not emulate a browser
// and cannot establish visual fidelity, sticky layout, or browser accessibility.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const context=vm.createContext({window:{}});
for(const file of ['content.js','geometry.js','intro-geometry.js','world.js','render.js']) {
  vm.runInContext(read('assets/'+file),context,{filename:file});
}
for (const script of ['app.js','globe.js','intro.js','interface-reveal.js']) {
  new vm.Script(read('assets/'+script),{filename:script});
}
const {IRI_CONTENT:content,IRI_INTRO_GEOMETRY:cinema,IRI_RENDER:render}=context.window;
const near=(a,b,label,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${label}: ${a} != ${b}`);
const files=new Set();

function localFile(relative) {
  relative=relative.split(/[?#]/,1)[0];
  assert.ok(relative&&!/^(?:[a-z]+:|\/\/|\/)/i.test(relative),`Asset must be relative: ${relative}`);
  const full=path.resolve(root,relative);
  assert.ok(full.startsWith(root+path.sep),`Asset escapes site directory: ${relative}`);
  assert.ok(fs.statSync(full).isFile(),`Missing asset ${relative}`);
  files.add(relative);
  return fs.readFileSync(full);
}

function webpSize(bytes) {
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  for(let offset=12;offset+8<=bytes.length;) {
    const type=bytes.toString('ascii',offset,offset+4),length=bytes.readUInt32LE(offset+4),data=offset+8;
    if(type==='VP8X') return {width:1+bytes.readUIntLE(data+4,3),height:1+bytes.readUIntLE(data+7,3)};
    if(type==='VP8 ') return {width:bytes.readUInt16LE(data+6)&16383,height:bytes.readUInt16LE(data+8)&16383};
    if(type==='VP8L') {
      const bits=bytes.readUInt32LE(data+1);
      return {width:1+(bits&16383),height:1+((bits>>>14)&16383)};
    }
    offset=data+length+(length%2);
  }
  assert.fail('WebP dimensions missing');
}

const projectIds=Array.from(content.ru.projects.items,p=>p.id);
assert.equal(projectIds.length,21,'All 21 provided poster variants must remain available');
assert.equal(new Set(projectIds).size,21,'Poster IDs must be unique');
assert.ok(projectIds.includes('polden')&&projectIds.includes('polden-alt'),'Both supplied Noon posters must remain');

const places=context.window.IRI_GLOBE_PLACES;
const world=context.window.IRI_WORLD;
const mapEntries=[...content.ru.roadmap.pilot,...content.ru.roadmap.markets,...content.ru.roadmap.practices];
assert.deepEqual(Object.keys(places).sort(),mapEntries.map(item=>item.id).sort(),'The pilot and every market and practice have a globe destination');
assert.deepEqual(Array.from(places.abkhazia.countries),[],'The Sukhum pilot uses a point, without shading the enclosing country');
near(places.abkhazia.center[0],41.02,'Pilot longitude near Sukhum',.05);
near(places.abkhazia.center[1],43.00,'Pilot latitude near Sukhum',.05);
assert.deepEqual(Array.from(places.imda.countries),['SGP'],'Singapore is represented by its own boundary');
assert.ok(places.media.countries.length>1 && places.media.countries.includes('FRA'),'The European programme spans multiple countries, including the separate French CNC case');
function ringContains(ring,longitude,latitude) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [x1,y1]=ring[j], [x2,y2]=ring[i];
    if((y1>latitude)===(y2>latitude)) continue;
    if(longitude<x1+(latitude-y1)*(x2-x1)/(y2-y1)) inside=!inside;
  }
  return inside;
}
const checkedCountries=new Set();
for(const [id,place] of Object.entries(places)) {
  assert.equal(place.center.length,2,`${id}: longitude and latitude required`);
  const [longitude,latitude]=place.center;
  assert.ok(Number.isFinite(longitude)&&Math.abs(longitude)<=180 && Number.isFinite(latitude)&&Math.abs(latitude)<=90,`${id}: valid camera center`);
  if(id==='abkhazia') continue; // The symbol denotes an office at a city, unlike country-based study and market areas.
  assert.ok(place.countries.length>0 && new Set(place.countries).size===place.countries.length,`${id}: distinct ISO3 targets`);
  for(const iso of place.countries) {
    assert.match(iso,/^[A-Z]{3}$/,`${id}: ISO3 target`);
    if(checkedCountries.has(iso)) continue;
    const polygons=world[iso];
    assert.ok(Array.isArray(polygons)&&polygons.length>0,`${id}: missing country outline for ${iso}`);
    const bounds={west:180,east:-180,south:90,north:-90};
    for(const rings of polygons) {
      assert.ok(rings.length>0,`${iso}: polygon needs an exterior ring`);
      for(const ring of rings) {
        assert.ok(ring.length>=3,`${iso}: polygon needs at least three points`);
        for(const [lon,lat] of ring) {
          assert.ok(Number.isFinite(lon)&&Math.abs(lon)<=180 && Number.isFinite(lat)&&Math.abs(lat)<=90,`${iso}: valid boundary coordinate`);
          bounds.west=Math.min(bounds.west,lon);
          bounds.east=Math.max(bounds.east,lon);
          bounds.south=Math.min(bounds.south,lat);
          bounds.north=Math.max(bounds.north,lat);
        }
      }
    }
    assert.ok(bounds.east>bounds.west && bounds.north>bounds.south,`${iso}: area outline rather than a point`);
    checkedCountries.add(iso);
  }
  const centerOnLand=place.countries.some(iso=>world[iso].some(([outer,...holes])=>
    ringContains(outer,longitude,latitude) && !holes.some(hole=>ringContains(hole,longitude,latitude))
  ));
  assert.ok(centerOnLand,`${id}: globe focuses inside a highlighted country`);
}

for(const lang of ['ru','en']) {
  const c=content[lang],html=render.page(lang);
  assert.deepEqual(Array.from(c.projects.items,p=>p.id),projectIds,`${lang}: same portfolio ordering`);
  for (const list of ['markets','practices']) {
    assert.deepEqual(Array.from(c.roadmap[list],item=>item.id),Array.from(content.ru.roadmap[list],item=>item.id),`${lang}: matching ${list}`);
    assert.equal(c.roadmap[list].length,8,`${lang}: full list of ${list}`);
  }
  for (const [region, label] of Object.entries(c.roadmap.regions)) {
    assert.ok(label && c.roadmap.markets.some(market=>market.regions.includes(region)),`${lang}: populated filter ${region}`);
  }
  assert.ok(c.hero.title&&c.hero.lead&&c.contact.cta,`${lang}: required public copy`);
  assert.ok(!/(?<!\p{L})мост(?:ы|ов|ами|ом)?(?!\p{L})|\bbridges?\b|плацдарм|форпост|калькулятор|\bcalculator\b|stage[\s_-]*5|этап\s*5|пят(?:ый|ого) этап/iu.test(JSON.stringify(c)),`${lang}: removed internal/mission copy`);
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,`${lang}: unique document IDs`);
  for(const [,anchor] of html.matchAll(/\bhref="#([^"]+)"/g)) assert.ok(ids.includes(anchor),`${lang}: missing #${anchor} anchor`);
  for(const [,target] of html.matchAll(/\baria-(?:controls|labelledby)="([^"]+)"/g)) {
    for(const id of target.split(/\s+/)) assert.ok(ids.includes(id),`${lang}: missing accessible target #${id}`);
  }
  assert.equal((html.match(/<h1[\s>]/g)||[]).length,1,`${lang}: one page heading`);
  assert.ok(!/id="portfolio"|class="poster-card"|class="portfolio-grid"/.test(html),`${lang}: no redundant catalogue screen`);
  const sections = ['top','roadmap','model','partnership'].map(id=>html.indexOf(`<section id="${id}"`));
  assert.ok(sections.every((position,i)=>position > (sections[i-1] ?? 0)),`${lang}: intro, globe, next stage and contact in order`);
  assert.doesNotMatch(html,/<section\b[^>]*\bid="pilot"/,`${lang}: pilot has no duplicate standalone section`);
  assert.equal(html.slice(html.indexOf('<main'),sections[0]).includes('<section'),false,`${lang}: intro is the first screen`);
  const intro = html.slice(sections[0],sections[1]);
  assert.match(intro,/<div\b[^>]*class="intro-grid"[^>]*aria-hidden="true"/,`${lang}: first grid is decorative`);
  assert.ok(intro.includes(render.esc(c.hero.title)) && intro.includes(render.esc(c.hero.lead)),`${lang}: full approved hero text is available before scripts run`);
  assert.match(html,/<a\b[^>]*href="#roadmap"[^>]*class="skip"/,`${lang}: keyboard users can bypass the cinematic intro`);
  const scene = intro.match(/<div\b(?=[^>]*\bid="projects")[^>]*>[\s\S]*?<\/div>/)?.[0];
  assert.ok(scene,`${lang}: the original #projects anchor opens the poster layer of the intro`);
  assert.equal((scene.match(/<a class="scene-poster"/g)||[]).length,21,`${lang}: every mosaic poster is a real link`);
  assert.ok(!/scene-(?:message|title|header|footer|label|hint|poster-title)|<h[1-6]\b|<button\b/.test(scene),`${lang}: no foreground title, plaque, or control obscures posters`);
  assert.equal((scene.match(/<a\b/g)||[]).length,21,`${lang}: scene has only unobtrusive poster links`);
  for (const canvas of intro.match(/<canvas\b[^>]*>/g) || []) {
    assert.match(canvas,/aria-hidden="true"/,`${lang}: decorative cinema canvas does not duplicate accessible links`);
  }
  assert.match(html,/<a class="header-cta" href="#contact">/,`${lang}: header takes partners to contact`);
  assert.match(html,/<a class="button primary" href="#contact">/,`${lang}: hero CTA takes partners to contact`);
  const email = context.window.IRI_CONTACT.email;
  assert.ok(html.includes(`href="mailto:${email}?subject=${encodeURIComponent(c.contact.subject)}&amp;body=${encodeURIComponent(c.contact.body)}"`),`${lang}: localised email subject and template`);
  assert.ok(html.includes(`>${email}</span>`),`${lang}: copyable address even without JavaScript`);
  assert.equal(html.split(render.esc(c.contact.cta)).length-1,3,`${lang}: same CTA in header, hero and close`);
  assert.match(html,/<details class="market-practices">/,`${lang}: study details are optional`);
  const atlas=html.slice(sections[1],sections[2]);
  assert.ok(atlas.includes('id="pilot"'),`${lang}: previous pilot links target the globe`);
  assert.equal(c.roadmap.pilot.length,1,`${lang}: one existing pilot`);
  const pilot=c.roadmap.pilot[0];
  assert.equal(pilot.id,'abkhazia',`${lang}: the initial pilot is Abkhazia`);
  const detail=atlas.match(/<article\b[^>]*\bid="atlas-detail"[^>]*>([\s\S]*?)<\/article>/);
  assert.ok(detail && !/\bhidden\b/.test(detail[0].split('>')[0]),`${lang}: default pilot article is available before JS`);
  assert.ok(detail[1].includes(render.esc(pilot.text)) && detail[1].includes(render.esc(pilot.city)),`${lang}: initial card shows the pilot description and Sukhum`);
  assert.equal(html.split(render.esc(pilot.text)).length-1,1,`${lang}: the full pilot description appears exactly once`);
  assert.doesNotMatch(detail[1],/<a\b/,`${lang}: pilot copy has no source links`);
  const buttons=Array.from(atlas.matchAll(/<button\b[^>]*\bdata-atlas-group="([^"]+)"[^>]*>/g));
  assert.deepEqual(buttons.filter(btn=>btn[0].includes('aria-pressed="true"')).map(btn=>btn[1]),['pilot'],`${lang}: pilot is the only initial mode`);
  assert.ok(!/<div\b[^>]*\bid="atlas-view"[^>]*\bhidden\b/.test(atlas),`${lang}: default pilot content is visible without JS`);
  const initialPicker=atlas.match(/<select\b[^>]*id="atlas-place"[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.equal(initialPicker,render.atlasOptions([pilot]),`${lang}: globe is initially configured for Abkhazia`);
  for (const start of sections.slice(1)) {
    const block = html.slice(start,html.indexOf('</section>',start));
    assert.match(block,/^<section\b[^>]*\bdata-interface-reveal\b/,`${lang}: section participates in the retro reveal`);
    assert.match(block,/<[hp][^>]*\bdata-type-reveal\b/,`${lang}: section includes readable text for the typewriter`);
  }
  assert.match(atlas,/<canvas\b[^>]*\bid="market-globe"/,`${lang}: market section contains globe`);
  assert.match(atlas,/<select\b[^>]*\bid="atlas-place"/,`${lang}: keyboard-accessible country selection`);
  assert.ok(atlas.includes('id="atlas-detail"'),`${lang}: country description panel`);
  for(const group of ['markets','practices']) {
    assert.ok(atlas.includes(`data-atlas-group="${group}"`),`${lang}: selectable ${group} layer`);
    const picker=render.atlasOptions(c.roadmap[group]);
    for(const item of c.roadmap[group]) {
      const destination=group==='markets'?item.name:item.market;
      const detail=render.atlasDetail(c.roadmap,group,item);
      assert.ok(picker.includes(`<option value="${item.id}">${render.esc(destination)}</option>`),`${lang}: country name for ${item.id}`);
      assert.ok(detail.includes(render.esc(item.text)),`${lang}: selected description for ${item.id}`);
      if(group==='practices') assert.ok(detail.includes(render.esc(item.name)),`${lang}: selected institute name for ${item.id}`);
      const fallbackId=(group==='markets'?'market-':'practice-')+item.id;
      assert.ok(atlas.includes(`id="${fallbackId}"`) && atlas.includes(render.esc(item.text)),`${lang}: static description for ${item.id}`);
      assert.ok(atlas.includes(`data-atlas-card="${item.id}"`),`${lang}: card opens ${item.id} on the globe`);
    }
  }
  for(const step of [-1,1]) assert.match(atlas,new RegExp(`<button\\b[^>]*data-atlas-step="${step}"`),`${lang}: native place navigation`);
  for (const market of c.roadmap.markets) {
    assert.ok(market.regions.every(region=>region in c.roadmap.regions),`${lang}: known regions for ${market.id}`);
    assert.ok(ids.includes(`market-${market.id}`),`${lang}: card for ${market.id}`);
  }
  assert.doesNotMatch(atlas,/<img\b[^>]*src="assets\/pilot-/,`${lang}: globe is the only map in the pilot`);
  assert.match(html,/<dialog[^>]+aria-labelledby="dialog-title"/,`${lang}: named native modal`);
  for(const [,tag] of html.matchAll(/<(img\b[^>]+)>/g)) assert.match(tag,/\balt="/,`${lang}: image alternative text present`);
  for(const p of c.projects.items) {
    assert.ok(p.title.trim(),`${lang}: project title`);
    const full=webpSize(localFile(p.image)),thumb=webpSize(localFile(p.thumb));
    assert.equal(full.width,p.width,`${p.id}: declared image width`);
    assert.equal(full.height,p.height,`${p.id}: declared image height`);
    assert.equal(thumb.width,p.thumbWidth,`${p.id}: actual srcset width`);
    near(thumb.width/thumb.height,full.width/full.height,`${p.id}: thumbnail ratio`,.012);
    assert.ok(html.includes(`href="${p.image}" data-project="${p.id}"`),`${lang}: usable no-JS image link`);
    const anchor=scene.match(new RegExp(`<a class="scene-poster" id="scene-${p.id}"[\\s\\S]*?<\\/a>`))?.[0];
    assert.ok(anchor,`${lang}/${p.id}: stable scene focus target`);
    assert.ok(anchor.includes(`href="${p.image}"`)&&anchor.includes(`data-project="${p.id}"`),`${lang}/${p.id}: mosaic opens existing full poster`);
    assert.ok(anchor.includes(`aria-label="${render.esc(p.title)}"`),`${lang}/${p.id}: accessible project title`);
    assert.ok(anchor.includes(`src="${p.thumb}"`),`${lang}/${p.id}: scene downloads thumbnail only`);
    assert.ok(anchor.includes(`title="${render.esc(p.title)}"`),`${lang}/${p.id}: native project title without an overlay`);
    assert.ok(!html.includes(`src="${p.image}"`)&&!html.includes(`srcset="${p.image}`),`${lang}/${p.id}: full poster deferred until opening`);
  }
}

const items=content.ru.projects.items;
const viewports=[
  [768,480],[1024,620],[1440,700],[1920,960],[2560,960],
  [320,560],[375,667],[390,844],[667,375],[844,390]
];
let poseSamples=0;
for (const [width,height] of viewports) {
  const label=`${width}×${height}`;
  const layout=cinema.layout(items,width,height);
  const posesAt=(progress,appearance)=>items.map((_,i)=>cinema.pose(layout,i,progress,appearance));
  const empty=posesAt(0,0);
  assert.ok(empty.every(p=>p.opacity===0),`${label}: the first grid is empty`);
  const scattered=posesAt(0,1).filter(p=>p.opacity>0);
  assert.ok(scattered.length>=3 && Math.max(...scattered.map(p=>p.width))>1.5*Math.min(...scattered.map(p=>p.width)),`${label}: opening poster sizes vary`);
  const first=cinema.frame(layout,0);
  assert.ok(first.gridOpacity>0 && !first.interfaceVisible && first.logoOpacity===0 && first.copyProgress===0,`${label}: only the grid appears at entry`);

  // The full-bleed wall must cover every pixel, including partial edge tiles.
  // Check the geometrical union row by row so a gap cannot be masked by an overlap.
  const wall=posesAt(cinema.wallStop,0);
  const boundaries=new Set([0,height]);
  const clipY=value=>Math.max(0,Math.min(value,height));
  for (const tile of wall) {
    near(tile.opacity,1,`${label}: full poster wall even when scrolling skips the timed reveal`);
    boundaries.add(clipY(tile.y));
    boundaries.add(clipY(tile.y+tile.height));
  }
  const ys=Array.from(boundaries).sort((a,b)=>a-b);
  for (let row=1;row<ys.length;row++) {
    if (ys[row]-ys[row-1]<1e-6) continue;
    const y=(ys[row]+ys[row-1])/2;
    const intervals=wall.filter(p=>p.y<=y && y<=p.y+p.height)
      .map(p=>[Math.max(0,p.x),Math.min(width,p.x+p.width)])
      .filter(([start,end])=>end>start).sort((a,b)=>a[0]-b[0]);
    let right=0;
    for (const [start,end] of intervals) {
      assert.ok(Math.abs(start-right)<1e-5,`${label}: no gap or overlap at x=${right}, y=${y}`);
      right=end;
    }
    near(right,width,`${label}: tiles reach the viewport's right edge at y=${y}`,1e-5);
  }
  const assembled=cinema.frame(layout,cinema.wallStop);
  near(assembled.camera.scale,1,`${label}: the wall fills the view before zooming out`);
  near(assembled.camera.x,0,`${label}: wall camera starts at the left edge`);
  near(assembled.camera.y,0,`${label}: wall camera starts at the top edge`);
  let lastScale=Infinity;
  for (let frame=0;frame<=120;frame++) {
    const progress=cinema.wallStop+(0.7-cinema.wallStop)*frame/120;
    const state=cinema.frame(layout,progress);
    assert.ok(state.camera.scale>0 && state.camera.scale<=lastScale+1e-7,`${label}: wall zooms out continuously`);
    lastScale=state.camera.scale;
  }
  const centered=cinema.frame(layout,.7);
  near(centered.logo.x+centered.logo.width/2,width/2,`${label}: wordmark centers horizontally`);
  near(centered.logo.y+centered.logo.height/2,height/2,`${label}: wordmark centers vertically`);
  near(centered.logo.width/centered.logo.height,228/80,`${label}: original wordmark proportions`);
  near(Math.max(width,height)*centered.camera.scale,1,`${label}: posters resolve into one screen pixel`,.02);
  const logoX=(centered.camera.x+width*centered.camera.scale/2-centered.logo.x)*228/centered.logo.width;
  const logoY=(centered.camera.y+height*centered.camera.scale/2-centered.logo.y)*80/centered.logo.height;
  assert.ok(logoX>82&&logoX<105&&logoY>0&&logoY<80,`${label}: the final pixel falls on the solid stem of Р`);
  assert.ok(centered.gridOpacity===0 && centered.logoOpacity>0 && centered.copyProgress===0,`${label}: centered wordmark alone on solid background`);
  const settled=cinema.frame(layout,1);
  assert.ok(settled.logo.x+settled.logo.width/2<width/2 && settled.copyProgress===1 && settled.interfaceVisible,`${label}: logo docks left, approved copy and interface can be read`);

  for(const progress of [0,.04,.18,.25,.31,.4,.52,.67,.74,.8,.95,1]) {
    for(const appearance of [0,.5,1]) {
      for(const pose of posesAt(progress,appearance)) {
        assert.ok(['x','y','width','height','opacity'].every(key=>Number.isFinite(pose[key])),`${label}: finite poster rectangle`);
        assert.ok(pose.width>0 && pose.height>0 && pose.opacity>=0 && pose.opacity<=1,`${label}: valid poster size and opacity`);
        poseSamples++;
      }
    }
  }
  // A jump to the last frame and back must reproduce the original view exactly.
  assert.deepEqual(cinema.frame(layout,0),first,`${label}: backward scroll restores the opening state`);
}
const portrait=cinema.layout(items,390,844);
cinema.layout(items,844,390);
assert.deepEqual(cinema.layout(items,390,844).tiles,portrait.tiles,'Orientation changes restore the exact wall geometry');

// Only elapsed time advances here. The scroll pose stays on the opening grid.
assert.ok(cinema.arrivalDuration > 0 && cinema.arrivalDuration < 2000, 'The entire poster entrance finishes within two seconds');
for (const [width, height] of [[1440, 900], [390, 844]]) {
  const view = cinema.layout(items, width, height);
  const cx = width / 2, cy = height / 2;
  function checkRay(ray, aspect) {
    const tailX = ray.x1 - cx, tailY = ray.y1 - cy;
    const headX = ray.x2 - cx, headY = ray.y2 - cy;
    const headDistance = Math.hypot(headX, headY);
    near((tailX * headY - tailY * headX) / headDistance, 0, 'Ray points to the exact screen centre', 1e-5);
    assert.ok(tailX * headX + tailY * headY >= -.001 && Math.hypot(tailX, tailY) < headDistance,
      'The head travels outward, ahead of the tail on the same side of the centre');
    assert.ok(ray.frontWidth > ray.backWidth && ray.backWidth >= 0 && ray.opacity > 0 && ray.opacity <= 1,
      'The closer cross-section is wider than the far cross-section');
    near(ray.frontWidth, ray.frontHeight * aspect, 'The front face preserves the poster aspect ratio', 1e-5);
    near(ray.backWidth, ray.backHeight * aspect, 'The back face preserves the poster aspect ratio', 1e-5);
    for (const [x, y] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) {
      const ax = tailX + x * ray.backWidth, ay = tailY + y * ray.backHeight;
      const bx = headX + x * ray.frontWidth, by = headY + y * ray.frontHeight;
      near((ax * by - ay * bx) / Math.max(1, Math.hypot(bx, by)), 0,
        'Each corresponding pair of poster corners shares the screen vanishing point', 1e-5);
    }
  }
  const raysAt = (ms, geometry = view) => Array.from({length: cinema.warpRayCount}, (_, i) => ({
    ray: cinema.warpRay(geometry, i, ms), poster: view.scattered[i % view.scattered.length]
  })).filter(({ray}) => ray && ray.opacity > 0);
  assert.equal(raysAt(0).length, 0, 'The opening grid is clear before the flight');
  assert.equal(raysAt(120).length, 0, 'The background leaves the initial grid visible on its own');
  assert.equal(raysAt(cinema.arrivalDuration).length, 0, 'The star field clears when the posters settle');
  assert.equal(raysAt(cinema.arrivalDuration + 1000).length, 0, 'The star field does not restart behind the settled posters');
  // Measure just the visible part of each radial segment, clipping it at the frame edge.
  function visibleStreaks(ms) {
    return raysAt(ms).map(({ray}) => {
      const x = ray.x2 - cx, y = ray.y2 - cy;
      const head = Math.hypot(x, y), tail = Math.hypot(ray.x1 - cx, ray.y1 - cy);
      const edgeRatio = Math.max(Math.abs(x) / cx, Math.abs(y) / cy);
      const pixels = head / Math.max(1, edgeRatio) - tail;
      return {ray, pixels, edgeRatio, projectedLength: (head - tail) * edgeRatio / head,
        quadrant: Number(x > 0) + 2 * Number(y > 0)};
    }).filter(({ray, pixels}) => pixels > 8 && ray.opacity > .06 && Math.max(ray.frontWidth, ray.frontHeight) > .5);
  }
  for (const ms of [525, 800]) {
    const streaks = visibleStreaks(ms);
    assert.ok(streaks.length >= (view.portrait ? 22 : 35), `${width}×${height} @${ms}ms: a dense field of visible streaks`);
    assert.equal(new Set(streaks.map(streak => streak.quadrant)).size, 4, 'Background streaks populate every quadrant');
    assert.ok(streaks.every(({ray}) => Number.isInteger(ray.tone) && ray.tone >= 0 && ray.tone <= 2),
      'Every background streak uses one of three intensity levels');
  }
  const fieldTime = cinema.arrivalDuration / 2;
  const field = raysAt(fieldTime);
  assert.deepEqual(field, raysAt(fieldTime), 'The same camera time reproduces the same radial field');
  const shiftedLayout = {...view, scattered: view.scattered.map((poster, i) => {
    const scrollPose = cinema.pose(view, i, .12);
    return {...poster, x: scrollPose.x, y: scrollPose.y};
  })};
  assert.deepEqual(field, raysAt(fieldTime, shiftedLayout), 'Moving the posters leaves the background trajectories in place');
  const lengths = field.map(({ray}) => Math.hypot(ray.x2 - ray.x1, ray.y2 - ray.y1));
  const widths = field.map(({ray}) => ray.frontWidth);
  assert.ok(field.length >= 5 && Math.max(...lengths) > 2 * Math.min(...lengths)
    && Math.max(...widths) > Math.min(...widths), 'Several depths and trail lengths coexist in one frame');
  for (const {ray, poster} of field) {
    checkRay(ray, poster.width / poster.height);
  }
  const streaks = visibleStreaks(800);
  const medianLength = group => group.map(s => s.projectedLength).sort((a,b) => a-b)[Math.floor(group.length / 2)];
  const inner = streaks.filter(s => s.edgeRatio < .5), outer = streaks.filter(s => s.edgeRatio > .75);
  assert.ok(inner.length >= 2 && outer.length >= 2 && medianLength(outer) > medianLength(inner),
    'Short streaks near the centre lengthen towards the screen edges');
  const accelerating = Array.from({length: cinema.warpRayCount}, (_, i) => {
    const samples = [-16, 0, 16].map(offset => cinema.warpRay(view, i, fieldTime + offset));
    if (samples.some(ray => !ray || ray.opacity <= 0)) return false;
    const [a, b, c] = samples.map(ray => Math.hypot(ray.x2 - cx, ray.y2 - cy));
    return b > a && c - b > b - a + .00001;
  });
  assert.ok(accelerating.some(Boolean), 'At constant camera speed a projected star accelerates toward the viewer');
  const firstVisible = [];
  for (const [i, target] of view.scattered.entries()) {
    const sample = ms => cinema.arrival(view, i, ms);
    const label = `${width}×${height}/${items[i].id}`;
    if (!target.accent) {
      assert.equal(sample(cinema.arrivalDuration / 2), null, `${label}: secondary posters enter with scroll`);
      continue;
    }
    const opening = sample(0);
    for (const key of ['width', 'height', 'opacity']) assert.equal(opening[key], 0, `${label}: empty first frame`);
    for (const key of ['backWidth', 'backHeight', 'frontWidth', 'frontHeight', 'split', 'opacity']) {
      assert.equal(opening.trail[key], 0, `${label}: zero initial ${key}`);
    }
    for (const x of [opening.trail.x1, opening.trail.x2]) near(x, cx, `${label}: beam originates at centre x`, 1e-5);
    for (const y of [opening.trail.y1, opening.trail.y2]) near(y, cy, `${label}: beam originates at centre y`, 1e-5);
    assert.equal(sample(cinema.arrivalDuration), null, `${label}: the entrance finishes without scrolling`);
    const dx = target.x + target.width / 2 - cx, dy = target.y + target.height / 2 - cy;
    const radius = Math.hypot(dx, dy), aspect = target.width / target.height;
    const scrollTarget = cinema.pose(view, i, .12, 1);
    let flightStart, earlyArtwork = false, longThinApproach = false, previousDocked;
    let largestSplit = 0, previousHead = 0, retractingFrames = 0, convergingFrames = 0;
    for (let ms = 0; ms < cinema.arrivalDuration; ms += 8) {
      const state = sample(ms);
      if (!state) break;
      const {trail} = state;
      const length = Math.hypot(trail.x2 - trail.x1, trail.y2 - trail.y1);
      const head = ((trail.x2 - cx) * dx + (trail.y2 - cy) * dy) / (radius * radius);
      assert.equal(state.angle, 0, `${label}: cover stays upright for the whole flight`);
      assert.ok(state.width >= 0 && state.height >= 0 && state.opacity >= 0 && state.opacity <= 1,
        `${label}: valid cover dimensions and opacity`);
      near(state.width, target.width * head, `${label}: moving artwork scales with its projected distance`, 1e-5);
      near(state.height, target.height * head, `${label}: moving artwork has the same perspective on both axes`, 1e-5);
      near(trail.x2, state.x + state.width / 2, `${label}: the cover is centred on the beam head horizontally`, 1e-5);
      near(trail.y2, state.y + state.height / 2, `${label}: the cover is centred on the beam head vertically`, 1e-5);
      near(((trail.x2 - cx) * dy - (trail.y2 - cy) * dx) / radius, 0, `${label}: head follows its target ray`, 1e-5);
      assert.ok(head >= previousHead - 1e-8 && head <= 1 + 1e-8, `${label}: the head moves outward without overshoot`);
      previousHead = head;
      assert.ok(Number.isFinite(trail.split) && trail.split >= 0, `${label}: valid stereo displacement`);
      largestSplit = Math.max(largestSplit, trail.split);
      if (trail.opacity > 0 && length > 1e-5) {
        checkRay(trail, aspect);
        flightStart ??= ms;
      }
      if (head < 1 - 1e-8) {
        near(trail.x1, cx, `${label}: beam remains attached to the screen centre on x`, 1e-5);
        near(trail.y1, cy, `${label}: beam remains attached to the screen centre on y`, 1e-5);
        if (head > .08 && head < .4 && state.opacity > .25) earlyArtwork = true;
        if (head > .4) {
          near(state.opacity, 1, `${label}: full artwork is visible well before landing`, .001);
          const thickness = Math.max(trail.frontWidth, trail.frontHeight);
          longThinApproach ||= thickness > 0 && thickness < 5 && length > thickness * 5 && trail.opacity > 0;
        }
      } else {
        near(state.opacity, 1, `${label}: landing has no additional image reveal`, 1e-5);
        if (previousDocked && previousDocked.length < radius - 1e-4 && previousDocked.length > 1e-4 && length > 1e-4) {
          assert.ok(length < previousDocked.length, `${label}: the tail pulls into the stationary front`);
          assert.ok(trail.split <= previousDocked.split, `${label}: the colour channels converge during retraction`);
          if (previousDocked.split - trail.split > 1e-5) convergingFrames++;
          retractingFrames++;
        }
        previousDocked = {length, split: trail.split};
      }
      if (head > 0) {
        const scrolled = cinema.arrival(view, i, ms, scrollTarget);
        const x = cx + (scrollTarget.x + scrollTarget.width / 2 - cx) * head;
        const y = cy + (scrollTarget.y + scrollTarget.height / 2 - cy) * head;
        near(scrolled.trail.x2, x, `${label}: the beam follows the current scroll target on x`, 1e-5);
        near(scrolled.trail.y2, y, `${label}: the beam follows the current scroll target on y`, 1e-5);
        near(scrolled.width, scrollTarget.width * head, `${label}: early scroll retains perspective scaling`, 1e-5);
      }
    }
    assert.ok(earlyArtwork && longThinApproach && largestSplit > 1, `${label}: visible artwork travels on a long, narrow stereo beam`);
    assert.ok(retractingFrames >= 3 && convergingFrames >= 3, `${label}: the tail retracts while the full-size artwork remains fixed`);
    firstVisible.push(flightStart);

    // Sample immediately before the animated element hands off to the normal link.
    let left = flightStart, right = cinema.arrivalDuration;
    while (right - left > .01) {
      const mid = (left + right) / 2;
      if (sample(mid)) left = mid;
      else right = mid;
    }
    const last = sample(left), settled = cinema.pose(view, i, 0, 1);
    for (const key of ['x', 'y', 'width', 'height', 'opacity']) {
      near(last[key], settled[key], `${label}: continuous handoff of ${key}`, .02);
    }
    near(last.angle, 0, `${label}: the poster lands upright`, .001);
    near(Math.hypot(last.trail.x2 - last.trail.x1, last.trail.y2 - last.trail.y1), 0, `${label}: tail is fully retracted`, 1e-4);
    near(last.trail.opacity, 0, `${label}: trail clears at handoff`, 1e-4);
    near(last.trail.split, 0, `${label}: no residual colour offset at handoff`, 1e-4);
    const scrolled = cinema.arrival(view, i, left, scrollTarget);
    for (const key of ['x', 'y', 'width', 'height']) {
      near(scrolled[key], scrollTarget[key], `${label}: early scroll updates the landing ${key}`, .02);
    }
    assert.equal(cinema.arrival(view, i, right, scrollTarget), null, `${label}: early scroll preserves the clock`);
  }
  assert.ok(Math.min(...firstVisible) > 16, 'The grid is visible before the first poster launches');
  assert.equal(new Set(firstVisible).size, firstVisible.length, 'Opening posters launch at distinct times');
}

const index=read('index.html');
const scriptOrder=Array.from(index.matchAll(/<script\b[^>]*src="assets\/([^"?]+)/g),m=>m[1]);
for(const source of ['geometry.js','world.js','globe.js','intro-geometry.js','intro.js','interface-reveal.js']) {
  assert.ok(scriptOrder.includes(source) && scriptOrder.indexOf(source)<scriptOrder.indexOf('app.js'),`The built page loads ${source} before initialising the page`);
}
assert.ok(index.includes(`<div id="app">${render.page('ru')}</div>`),'Rebuild index.html after changing content/render');
assert.match(index,/<html lang="ru">/);
assert.match(index,/<noscript>[\s\S]*\.controls,\.menu-toggle\{display:none\}[\s\S]*\.menu-panel,nav\{display:flex/,'No-JS navigation and controls');
const noScript=index.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1]||'';
assert.ok(!/[^{}]*\.(?:intro-posters|scene-poster|intro-copy)\b[^{}]*\{[^}]*display\s*:\s*none/.test(noScript),'No-JS hero copy and image links remain visible');
const firstPaintScript=index.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(firstPaintScript,'The intro first-paint bootstrap is in the head');
for(const [matches,observers,expectCinematic] of [[false,true,true],[true,true,false],[false,false,false]]) {
  const classNames=new Set(), events=new Map();
  const window={matchMedia:()=>({matches}),IntersectionObserver:observers,ResizeObserver:observers,
    addEventListener:(name,callback)=>events.set(name,callback)};
  const classList={add:name=>classNames.add(name),remove:name=>classNames.delete(name)};
  vm.runInNewContext(firstPaintScript,{window,document:{documentElement:{classList}},matchMedia:window.matchMedia});
  assert.equal(classNames.has('intro-pending'),expectCinematic,'A grid-only first paint requires motion and observer support');
  events.get('load')?.();
  assert.ok(!classNames.has('intro-pending'),'Loading or failed enhancement releases the temporary first-paint state');
}
for (const [,tag,asset] of index.matchAll(/<((?:script|link)\b[^>]*?)(?:src|href)="([^"]+)"/g)) {
  if (tag.includes('rel="canonical"')) continue;
  const bytes=localFile(asset);
  const query=asset.split('?')[1];
  if (query) assert.equal(new URLSearchParams(query).get('v'),createHash('sha256').update(bytes).digest('hex').slice(0,10),`Rebuild index.html after editing ${asset.split('?')[0]}`);
}
assert.match(index,/<meta property="og:title" content="[^"]+">/);
const shareUrl = index.match(/<meta property="og:image" content="([^"]+)">/)?.[1];
assert.ok(shareUrl?.endsWith('assets/share.jpg'),'Open Graph points to a bundled image');
assert.ok(localFile('assets/share.jpg').subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff])),'JPEG social preview');
assert.match(index,/<meta property="og:image:width" content="1200">/);
assert.match(index,/<meta property="og:image:height" content="630">/);
const css=read('assets/site.css'),app=read('assets/app.js');
const hatchRule=group=>css.match(new RegExp(`\\.hatch-${group}\\s*\\{([^}]+)\\}`))?.[1] || '';
const marketRule=hatchRule('markets'),practiceRule=hatchRule('practices');
assert.match(marketRule,/repeating-linear-gradient\(\s*135deg/, 'Market legend uses ascending diagonal lines');
assert.match(practiceRule,/radial-gradient\(/, 'The institute legend uses dots');
assert.doesNotMatch(practiceRule,/linear-gradient/, 'The institute legend has no additional hatch');
assert.match(hatchRule('pilot'),/border-radius:\s*50%/, 'Sukhum has a distinct point symbol');
for(const rule of [marketRule,practiceRule]) {
  assert.match(rule,/color:\s*var\(--g\)/, 'Both legend symbols use the same green ink');
}
// Sample the actual raster calculations without adding a public debugging API.
function sampleRenderer(file,names,globals={}) {
  const scope={window:{},...globals};
  const source=read('assets/'+file);
  vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, `window.sample = {${names.join(',')}}; })();`),scope,{filename:file});
  return scope.window.sample;
}
const {zoneCoverage,zoneStyles,accent}=sampleRenderer('globe.js',['zoneCoverage','zoneStyles','accent']);
assert.equal(accent.toLowerCase(),css.match(/--g:\s*(#[a-f\d]{6})/i)[1].toLowerCase(),'Map ink matches the colour of the legend');
const {markets,practices}=zoneStyles;
for(const offset of [0,1,3,5,12]) {
  near(zoneCoverage(markets,offset,-offset,.2),1,'Continuous ascending market stripe');
  near(zoneCoverage(markets,offset+markets.spacing/Math.SQRT2,-offset,.2),0,'Clear gap between parallel stripes');
}
for(const offset of [-2,-1,0,1,2]) {
  const center=offset*practices.spacing,half=practices.spacing/2;
  near(zoneCoverage(practices,center,center,.2),1,'Institute dot centre');
  near(zoneCoverage(practices,center+half,center,.2),0,'Institute dot horizontal separation');
  near(zoneCoverage(practices,center,center+half,.2),0,'Institute dot vertical separation');
}
for(const file of ['crt.css','logo-crt.css']) {
  assert.ok(index.includes(`href="assets/${file}?`),`The current page loads ${file}`);
}
const crt=read('assets/crt.css');
assert.match(crt,/position:\s*fixed/, 'The tracking effect follows the viewport while scrolling');
assert.match(crt,/pointer-events:\s*none/, 'The tracking effect never intercepts controls');
assert.match(crt,/prefers-reduced-motion:\s*reduce/, 'The tracking effect respects the system motion preference');
assert.match(crt,/\.quiet\b/, 'The tracking effect follows the VHS switch');
assert.match(crt,/height:\s*90px\b/, 'The tracking band is confined to a 90-pixel strip');
assert.match(crt,/top:\s*-100px\b/, 'The band begins above the viewport');
assert.match(crt,/animation:[^;{}]*\b9s\s+linear\s+infinite\b/, 'The tracking pass repeats every nine seconds');
assert.match(crt,/translateY\(calc\(100vh\s*\+\s*200px\)\)/, 'The pass clears the bottom edge before repeating');
assert.match(crt,/opacity:\s*0?\.07\b/, 'The tracking band has the low opacity of the reference');
assert.doesNotMatch(crt,/repeating-linear-gradient|radial-gradient|url\(/i, 'The tracking layer leaves the surrounding viewport flat');
assert.doesNotMatch([css, crt, read('assets/intro.css')].join('\n'), /phosphor-grain|crt-grain-phase|--crt-(?:glass|scan|aperture)/, 'The flat background has no full-screen grain, vignette or CRT lattice');
for(const [,filename] of crt.matchAll(/url\(["']?([^"')]+)["']?\)/g)) localFile('assets/'+filename);
const logoCrt=read('assets/logo-crt.css');
assert.match(logoCrt,/\.small-brand\b/, 'The small navigation logo has its own readable raster');
assert.match(logoCrt,/\.logo-crt-face/, 'The large mark displays its pixel surface');
assert.match(logoCrt,/repeating-linear-gradient\(\s*(?:to bottom|180deg)[^;{}]*\b2px\b[^;{}]*\b3px\b/i,'The logo raster repeats horizontally with two bright rows and one dim row');
assert.match(logoCrt,/--logo-split:\s*4px\b/, 'The resting mark has the four-pixel colour offset');
assert.match(logoCrt,/--logo-red:\s*rgba\(255,\s*46,\s*92,\s*\.55\)/,'The left ghost uses the original translucent magenta');
assert.match(logoCrt,/--logo-cyan:\s*rgba\(0,\s*214,\s*255,\s*\.5\)/,'The right ghost uses the original translucent cyan');
assert.match(logoCrt,/drop-shadow\(calc\(-1 \* var\(--logo-split\)\) 0 0 var\(--logo-red\)\)\s*drop-shadow\(var\(--logo-split\) 0 0 var\(--logo-cyan\)\)/,'The two hard-edged ghosts are offset to opposite sides');
assert.match(logoCrt,/\b7s\b/, 'The logo glitch follows the seven-second cycle');
assert.match(logoCrt,/inset\(30%\s+[-\d.px]+\s+40%(?:\s+[-\d.px]+)?\)/,'The glitch preserves the reference horizontal slice');
assert.match(logoCrt,/prefers-reduced-motion:\s*(?:reduce|no-preference)/,'Logo movement respects reduced motion');
assert.doesNotMatch(read('assets/intro.js'),/\bstripes\[x\]/,'Zooming never replaces horizontal rows with a vertical colour aperture');
const {greenExposure,phosphorGreen,drawBeam,drawStarField}=sampleRenderer('intro.js',
  ['greenExposure','phosphorGreen','drawBeam','drawStarField'], {window:{IRI_INTRO_GEOMETRY:cinema}});
assert.equal(phosphorGreen,accent,'The poster pixel resolves into the same green as the IRI mark');
near(greenExposure(1),1,'The single-pixel poster tile takes on the full green exposure');
near(greenExposure(500),0,'The full-size mosaic retains the source poster colours');
let previousExposure=0;
for(let pitch=50;pitch>=1;pitch-=.5) {
  const value=greenExposure(pitch);
  assert.ok(value>=previousExposure && value<=1,'The original tile gains colour continuously during zoom-out');
  previousExposure=value;
}
// Record the actual ribbon fills in ray-local coordinates, after the canvas rotation.
function paintedChannels(split) {
  const channels = new Map();
  let path;
  const ctx = {
    save(){}, restore(){}, transform(){}, closePath(){},
    createLinearGradient() {
      return {addColorStop(_, colour) {this.colour = colour.slice(0, 7);}};
    },
    beginPath() {path = [];},
    moveTo(x, y) {path.push({x,y});},
    lineTo(x, y) {path.push({x,y});},
    fill() {
      const end = Math.max(...path.map(point => point.x));
      const tip = path.filter(point => point.x === end);
      const offset = tip.reduce((total, point) => total + point.y, 0) / tip.length;
      channels.set(this.fillStyle.colour, offset);
    }
  };
  drawBeam(ctx, {x1:0, y1:0, x2:100, y2:0, backWidth:.1, backHeight:.2,
    frontWidth:1, frontHeight:2, split, opacity:1});
  return channels;
}
const channels = paintedChannels(5);
const offsetFor = predicate => [...channels].find(([hex]) => predicate(...hex.slice(1).match(/../g).map(s => parseInt(s,16))))?.[1];
const magenta = offsetFor((r,g,b) => r > 180 && b > g + 40);
const cyan = offsetFor((r,g,b) => b > 180 && g > r + 60);
assert.ok(magenta * cyan < 0 && channels.get(phosphorGreen) === 0, 'Magenta and cyan flank the green beam on opposite sides');
assert.deepEqual([...paintedChannels(0).values()], [0], 'Only a centred beam remains after the stereo channels align');
function countStarMarks(view, ms, renderField = drawStarField) {
  const marks = {points:0, lines:0, peakAlpha:0, colours:new Set()};
  function record(type, colour, alpha) {
    if (alpha <= .01) return;
    marks[type]++;
    marks.colours.add(colour);
    marks.peakAlpha = Math.max(marks.peakAlpha, alpha);
  }
  const ctx = {
    save(){}, restore(){}, beginPath(){}, arc(){}, moveTo(){}, lineTo(){},
    fill() {record('points', this.fillStyle, this.globalAlpha);},
    stroke() {record('lines', this.strokeStyle, this.globalAlpha);}
  };
  renderField(ctx, view, ms);
  return marks;
}
for (const view of [portrait, cinema.layout(items,1440,900)]) {
  const dim = countStarMarks(view,180), fast = countStarMarks(view,800);
  assert.ok(dim.points > dim.lines && fast.lines > fast.points, 'The same star field changes from points to streaks');
  for (const frame of [dim,fast]) {
    assert.deepEqual(frame.colours, new Set([phosphorGreen]), 'Both dots and streaks use the green of the IRI mark');
  }
  assert.equal(countStarMarks(view,cinema.arrivalDuration).colours.size, 0, 'No background marks are painted after landing');
}
// Hold the projection and envelope fixed so only the material's intensity changes.
const oneStar = {warpRayCount:1, warpRay: (view, index, tone) => ({
  x1:0, y1:0, x2:view.length, y2:0, frontWidth:1, frontHeight:1, opacity:1, tone
})};
const singleStarRenderer = sampleRenderer('intro.js',['drawStarField'],{window:{IRI_INTRO_GEOMETRY:oneStar}}).drawStarField;
for (const length of [.25, 30]) {
  const levels = [0,1,2].map(tone => countStarMarks({length}, tone, singleStarRenderer).peakAlpha);
  assert.ok(levels[2] > 0, 'The brightest star is visible');
  near(levels[0] / levels[2], .60, 'The dim level uses 60% of peak brightness');
  near(levels[1] / levels[2], .81, 'The middle level uses 81% of peak brightness');
}
// The content reveal uncovers horizontal rows instead of square blocks.
for (const width of [390,1280]) {
  const canvas={getContext:()=>({fillRect(){}}),setAttribute(){}};
  const {pixelCurtain}=sampleRenderer('interface-reveal.js',['pixelCurtain'],{
    document:{body:{},createElement:()=>canvas},getComputedStyle:()=>({backgroundColor:'#121311'})
  });
  pixelCurtain({getBoundingClientRect:()=>({width,height:600}),append(){}});
  near(600/canvas.height,3,'The section reveal has a three-pixel row pitch');
  assert.ok(width/canvas.width>=2.8*600/canvas.height,'Each revealed segment is elongated horizontally');
}
assert.ok(/@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(css),'Reduced motion stylesheet');
assert.doesNotMatch(index+css+app,/#scene-hint|#timecode/,'Obsolete scene hints remain absent');
const totalBytes=Array.from(files).reduce((sum,file)=>sum+fs.statSync(path.join(root,file)).size,0);
console.log(`PASS: RU/EN markup, anchors, static image links, 21 posters/42 WebP assets, dimensions, ${poseSamples} animation poses, and desktop/mobile layouts at 10 sizes (including 375/390px and landscape).`);
console.log(`PASS: current static build and local runtime assets (${(totalBytes/1024/1024).toFixed(2)} MiB).`);
console.log('PASS: green radial star fields, staggered flying posters, centre-anchored stereo beams and scroll handoff at 390×844 and 1440×900.');
console.log(`PASS: default Sukhum pilot, ${mapEntries.length} bilingual globe destinations, ${checkedCountries.size} distinct country boundaries, market stripes and institute dots.`);
console.log('Scope: source/geometry/asset verification; browser rendering and interactive behaviour still require browser inspection.');
