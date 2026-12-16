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
const context=vm.createContext({window:{},URL,URLSearchParams});
for(const file of ['content.js','geometry.js','intro-geometry.js','poster-map.js','world.js','globe.js','render.js','terminal-art.js','partnership.js']) {
  vm.runInContext(read('assets/'+file),context,{filename:file});
}
for (const file of ['assets/site-map.js', 'assets/signoff.js', 'assets/institutes.js', 'assets/institute-art.js', 'scripts/institute-page.js', 'scripts/privacy-page.js']) {
  vm.runInContext(read(file), context, {filename: file});
}
for (const script of ['app.js','intro.js','interface-reveal.js','region-project.js','region.js']) {
  new vm.Script(read('assets/'+script),{filename:script});
}
const {IRI_CONTENT:content,IRI_INTRO_GEOMETRY:cinema,IRI_RENDER:render,IRI_PARTNERSHIP:terminal}=context.window;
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

const portfolio=Array.from(content.ru.projects.items);
const posterIds=portfolio.map(p=>p.id);
const originals=portfolio.filter(p=>!p.projectId || p.projectId===p.id);
const requiredPosters=[
  'slovo-patsana','landyshi','varvara','villi','ocharovannye','polden','knyaz-andrey','okolotochny',
  'asya-vasya','gromko-chestno','morozko','mikhailovskoe','chelyuskin','khimiya','gornolyzhka',
  'podrostki','amura','trudno-byt-bogom','etno','supergeroi','polden-alt',
  'tehnolayk','promysly','prityazhenie','gruzchiki','abkhazskie-kanikuly'
];
for(const id of requiredPosters) assert.ok(posterIds.includes(id),`Missing portfolio poster: ${id}`);
assert.equal(new Set(posterIds).size,posterIds.length,'Poster IDs must be unique');
assert.equal(new Set(portfolio.map(p=>p.image)).size,portfolio.length,'Each poster variant has its own full cover');
assert.equal(new Set(portfolio.map(p=>p.thumb)).size,portfolio.length,'Each poster variant has its own thumbnail');
assert.equal(portfolio.find(p=>p.id==='polden-alt').projectId,'polden','The alternate Noon artwork shares a project');

// These routes are explicit in the study. A festival screening, a clip and a
// production announcement must remain research evidence, even if they inspire a future release.
const proposedMarkets={
  khimiya:['belarus'],varvara:['kazakhstan','uzbekistan','uae'],etno:['kyrgyzstan','armenia'],
  supergeroi:['vietnam'],'gromko-chestno':['uae'],tehnolayk:['brazil'],promysly:['abkhazia']
};
const observedMarkets={prityazhenie:'armenia',gruzchiki:'brazil','abkhazskie-kanikuly':'abkhazia'};
const routeKeys=routes=>Array.from(routes,r=>[r.market,r.basis]);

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

// Region pages use a separate, higher-resolution geometry than the globe.
for (const {id} of mapEntries) {
  const svg = localFile(`assets/region-maps/${id}.svg`).toString('utf8');
  assert.match(svg, /<svg\b[^>]*\bviewBox="0 0 400 260"/, `${id}: scalable regional map`);
  assert.doesNotMatch(svg, /<(?:image|canvas|foreignObject)\b/i, `${id}: map geometry is native vector artwork`);
  const outlines = new Map();
  for (const [tag] of svg.matchAll(/<path\b[^>]*\bclass="region-map-outline"[^>]*>/g)) {
    const iso = tag.match(/\bdata-country="([A-Z]{3})"/)?.[1];
    const data = tag.match(/\bd="([^"]+)"/)?.[1];
    assert.ok(iso && data && !outlines.has(iso), `${id}: each outline has its own country code and path`);
    assert.match(data, /^M[\dMLZ\s.,+-]+$/i, `${id}/${iso}: finite vector coordinates`);
    const vertices = (data.match(/[ML]/gi) || []).length;
    assert.ok(vertices >= 2, `${id}/${iso}: nonempty outline`);
    outlines.set(iso, vertices);
  }
  const vertices = [...outlines.values()].reduce((sum, count) => sum + count, 0);
  if (id === 'abkhazia') {
    assert.match(svg, /\bclass="region-map-pin"/, 'The pilot retains the Sukhumi marker');
    assert.ok(vertices > 60, 'The Sukhumi close-up includes detailed coastal contours');
  } else {
    const countries = Array.from(places[id].countries);
    assert.deepEqual([...outlines.keys()].sort(), countries.slice().sort(),
      `${id}: profile map covers the same countries as the globe`);
    const globeVertices = countries.flatMap(iso => world[iso]).flatMap(polygon => polygon)
      .reduce((sum, ring) => sum + ring.length, 0);
    assert.ok(vertices > globeVertices * 2, `${id}: regional outline has substantially more detail than the globe`);
  }
}

for(const lang of ['ru','en']) {
  const c=content[lang],html=render.page(lang);
  assert.deepEqual(Array.from(c.projects.items,p=>p.id),posterIds,`${lang}: same portfolio ordering`);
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
  const sections = ['<section id="top"', '<section id="roadmap"', '<section id="programme"', '<section id="partnership"', '<footer id="transmission"'].map(selector=>html.indexOf(selector));
  assert.ok(sections.every((position,i)=>position > (sections[i-1] ?? 0)),`${lang}: intro, globe, programme, partnership and sign-off in order`);
  assert.doesNotMatch(html,/<section\b[^>]*\bid="pilot"/,`${lang}: pilot has no duplicate standalone section`);
  assert.equal(html.slice(html.indexOf('<main'),sections[0]).includes('<section'),false,`${lang}: intro is the first screen`);
  const intro = html.slice(sections[0],sections[1]);
  assert.match(intro,/<canvas\b[^>]*class="intro-globe"[^>]*aria-hidden="true"/,`${lang}: opening globe is decorative`);
  assert.match(intro,/<div\b[^>]*class="intro-grid"[^>]*aria-hidden="true"/,`${lang}: poster grid is decorative`);
  assert.ok(intro.includes(render.esc(c.hero.title)) && intro.includes(render.esc(c.hero.lead)),`${lang}: full approved hero text is available before scripts run`);
  assert.match(html,/<a\b[^>]*href="#roadmap"[^>]*class="skip"/,`${lang}: keyboard users can bypass the cinematic intro`);
  const scene = intro.match(/<div\b(?=[^>]*\bid="projects")[^>]*>[\s\S]*?<\/div>/)?.[0];
  assert.ok(scene,`${lang}: gallery preserves the #projects anchor`);
  assert.equal((scene.match(/<a class="scene-poster"/g)||[]).length,posterIds.length,`${lang}: every mosaic poster is a real link`);
  assert.ok(!/scene-(?:message|title|header|footer|label|hint|poster-title)|<h[1-6]\b|<button\b/.test(scene),`${lang}: no foreground title, plaque, or control obscures posters`);
  assert.equal((scene.match(/<a\b/g)||[]).length,posterIds.length,`${lang}: scene has only unobtrusive poster links`);
  for (const canvas of intro.match(/<canvas\b[^>]*>/g) || []) {
    assert.match(canvas,/aria-hidden="true"/,`${lang}: decorative cinema canvas does not duplicate accessible links`);
  }
  const navBar=html.slice(html.indexOf('<div class="nav-row wrap">'),html.indexOf('</header>'));
  const partnershipLink = `href="partnership.html?lang=${lang}"`;
  const caption = intro.match(/<div class="intro-caption">([\s\S]*?)<\/div>/)?.[1];
  for (const line of [c.hero.offer, c.hero.audience]) {
    assert.ok(line && caption?.includes(render.esc(line)), `${lang}: offer and audience appear in the opening shot`);
  }
  assert.equal((intro.match(/<section\b/g) || []).length, 1, `${lang}: poster selection is part of the intro`);
  assert.doesNotMatch(intro, /gallery-controls|intro-showcase|intro-actions/);
  for (const entry of ['href="#projects"', 'href="#roadmap"', 'href="#programme"', 'href="#partnership"', partnershipLink]) {
    assert.ok(navBar.includes(entry), `${lang}: primary navigation offers ${entry}`);
  }
  for (const control of ['data-lang="ru"', 'data-lang="en"', 'data-action="effects"']) {
    assert.ok(navBar.includes(control),`${lang}: main bar retains ${control}`);
  }
  assert.ok(intro.indexOf('class="intro-copy"') > intro.indexOf('class="intro-stage"'));
  for (const part of ['class="scroll-guide"','data-intro-toggle','data-intro-skip','data-intro-step','data-intro-type','class="intro-caption"']) {
    assert.ok(intro.includes(part), `${lang}: ready to navigate with ${part}`);
  }
  assert.doesNotMatch(html, /cookie-dialog|cookie-choice|cookie-settings|consent-pending/);
  const atlas=html.slice(sections[1],sections[2]);
  const programme=html.slice(sections[2],sections[3]);
  const formats=html.slice(sections[3],sections[4]);
  const siteMap=html.slice(sections[4],html.indexOf('</footer>',sections[4]));
  assert.ok(intro.includes('href="#pilot"') && atlas.includes('href="#programme"'));
  assert.ok(c.hero.scale.every(([value, name]) => intro.includes(value) && intro.includes(name)));
  assert.doesNotMatch(programme, /<img\b|<time\b|programme-(?:steps|markets|feature)|Реализовано|В работе|Планируется|In production|Completed|Planned/i, `${lang}: a title card without news or status labels`);
  const result = c.programme;
  for (const label of [result.title, result.origin, c.roadmap.pilot[0].name, result.budgetUnit, ...result.countLabel, ...result.budgetLabel]) {
    assert.ok(label && programme.includes(render.esc(label)), `${lang}: pilot title card includes ${label}`);
  }
  assert.match(programme, /<span>2026<\/span>/);
  assert.match(programme, /<strong>8<\/strong>[\s\S]*?<strong>800<span>\+<\/span>/);
  const pilotIndex = programme.match(/<details class="programme-projects">([\s\S]*?)<\/details>/)?.[1];
  assert.ok(pilotIndex?.includes('<summary>') && [result.showProjects, result.showResults].every(label => pilotIndex.includes(render.esc(label))));
  const titlesInPilot = Array.from(result.pilotProjects, entry => entry.title || c.projects.items.find(p => p.id === entry.project)?.title);
  assert.equal(new Set(titlesInPilot).size, 8, `${lang}: eight distinct projects in the pilot`);
  assert.equal((pilotIndex.match(/<li>/g) || []).length, 8);
  assert.ok(titlesInPilot.every(title => title && pilotIndex.includes(render.esc(title))));
  assert.match(pilotIndex, /href="#project-abkhazskie-kanikuly" data-project="abkhazskie-kanikuly" aria-haspopup="dialog"/);
  assert.ok(formats.includes(render.esc(c.partnership.title)) && formats.includes('data-format-context') && formats.includes('data-clear-selection'));
  assert.equal((formats.match(/data-format="/g) || []).length, 4);
  assert.deepEqual(Array.from(c.partnership.formats, item => item.id), ['distribution','production','support','media']);
  for (const format of c.partnership.formats) {
    const params = `lang=${lang}&format=${format.id}&from=partnership`;
    const action = formats.split(`href="partnership.html?${render.esc(params)}" data-format="${format.id}"`)[1]?.split('</a>')[0];
    assert.ok(action && [format.action, format.title, format.text].every(line => line && action.includes(render.esc(line))),
      `${lang}: ${format.id} links directly to the matching form`);
    const request = terminal.context(lang, new URLSearchParams(params + '&region=brazil&project=tehnolayk'));
    assert.equal(request.format, format.id);
    assert.equal(request.project, 'tehnolayk');
    assert.equal(request.country, c.roadmap.markets.find(market => market.id === 'brazil').name);
    assert.equal(request.back, `index.html?lang=${lang}&region=brazil&project=tehnolayk#partnership`);
  }
  assert.match(siteMap, /<nav id="site-map"[^>]+aria-label="[^"]+"/, `${lang}: labelled footer navigation`);
  assert.doesNotMatch(siteMap, /<(?:details|dialog|summary|h[1-6])\b|site-map-(?:tree|range|limb)|cassette/, `${lang}: flat footer navigation`);
  assert.ok(siteMap.includes('END OF TRANSMISSION') && siteMap.includes('class="iri-logo"'), `${lang}: final slate and original mark`);
  const titles = Array.from(render.projectList(c.projects.items)).sort((a,b)=>a.title.localeCompare(b.title,lang));
  const countries = [...c.roadmap.pilot, ...c.roadmap.markets];
  const sectionsByName = {projects: titles, countries, institutes: c.roadmap.practices, contacts: null};
  const switches = Array.from(siteMap.matchAll(/<button\b[^>]*data-section="([^"]+)"[^>]*>[\s\S]*?<\/button>/g));
  assert.deepEqual(switches.map(match=>match[1]), Object.keys(sectionsByName), `${lang}: four footer controls in reading order`);
  for (const [button, section] of switches) {
    assert.ok(button.includes(`aria-controls="end-${section}"`) && siteMap.includes(`id="end-${section}"`), `${lang}: ${section} targets the footer panel`);
    const items = sectionsByName[section];
    if (items) assert.equal(button.match(/<sup\b[^>]*>\s*(\d+)\s*<\/sup>/)?.[1], String(items.length).padStart(2,'0'), `${lang}: ${section} item count`);
  }
  const projectLinks = Array.from(siteMap.matchAll(/<a\b[^>]*data-project="([^"]+)"[^>]*>[\s\S]*?<\/a>/g));
  assert.deepEqual(projectLinks.map(link=>link[1]), titles.map(p=>p.id), `${lang}: each project appears once in alphabetical order`);
  for (const [i, [link, id]] of projectLinks.entries()) {
    assert.ok(link.includes(`href="#project-${id}"`) && link.includes(render.esc(titles[i].title)), `${lang}: footer opens ${id} by title`);
  }
  for (const id of ['markets','practices','model','contact','partnership']) {
    assert.ok(ids.includes(id), `${lang}: retained #${id} destination`);
  }
  const {email,site} = context.window.IRI_CONTACT;
  for (const target of ['#top', `partnership.html?lang=${lang}&format=distribution`, `privacy.html?lang=${lang}`, `mailto:${email}`, site]) {
    assert.ok(siteMap.includes(`href="${render.esc(target)}"`), `${lang}: retained footer link ${target}`);
  }
  assert.ok(siteMap.includes(render.esc(c.footer.credit)), `${lang}: legal name available in contacts`);
  assert.match(intro, /<input class="intro-progress" type="range"/);
  for (const action of ['search','random','in','out','home','next','open']) {
    assert.ok(intro.includes(`data-map="${action}"`), `${lang}: poster control ${action}`);
  }
  assert.doesNotMatch(html, /class="(?:market-directory|market-practices|next-stage|contact-copy)|id="atlas-intro"/, `${lang}: no duplicate directories or legacy contact block`);
  assert.ok(atlas.includes('id="pilot"'),`${lang}: previous pilot links target the globe`);
  assert.doesNotMatch(atlas, /id="roadmap-title"|География международной работы ИРИ|IRI’s international work/);
  assert.deepEqual(Array.from(atlas.matchAll(/<g class="track-(region|projects)"/g), match => match[1]),
    ['region', 'projects'], `${lang}: independent region and project trackers`);
  assert.match(atlas, /<g class="track-projects"[^>]*>\s*<g class="track-project-lines"><\/g>/, `${lang}: a separate SVG group holds the paths to project cards`);
  assert.match(atlas, /<button[^>]+data-atlas-tour aria-pressed="true"/, `${lang}: automatic rotation can be paused`);
  assert.equal(c.roadmap.pilot.length,1,`${lang}: one existing pilot`);
  const pilot=c.roadmap.pilot[0];
  assert.equal(pilot.id,'abkhazia',`${lang}: the initial pilot is Abkhazia`);
  assert.ok(siteMap.includes(`href="regions/${pilot.id}.html?lang=${lang}"`), `${lang}: the pilot is accessible alongside the markets`);
  const detail=atlas.match(/<article\b[^>]*\bid="atlas-detail"[^>]*>([\s\S]*?)<\/article>/);
  assert.ok(detail && !/\bhidden\b/.test(detail[0].split('>')[0]),`${lang}: default pilot article is available before JS`);
  assert.ok(detail[1].includes(render.esc(pilot.text)) && detail[1].includes(`>${render.esc(pilot.name)}</a>`),
    `${lang}: the initial card retains the pilot description and uses the short region title`);
  assert.equal(html.split(render.esc(pilot.text)).length-1,1,`${lang}: the full pilot description appears exactly once`);
  assert.ok(detail[1].includes(`href="regions/${pilot.id}.html?lang=${lang}"`),`${lang}: the default pilot title links to its full page`);
  const buttons=Array.from(atlas.matchAll(/<button\b[^>]*\bdata-atlas-group="([^"]+)"[^>]*>/g));
  assert.deepEqual(buttons.filter(btn=>btn[0].includes('aria-pressed="true"')).map(btn=>btn[1]),['pilot'],`${lang}: pilot is the only initial mode`);
  const globeView=atlas.indexOf('id="market-globe"');
  assert.ok(buttons.length===3 && buttons.every(button=>button.index<globeView),`${lang}: mode switches precede the globe`);
  assert.ok(buttons.every(button=>button[0].includes('aria-controls="atlas-detail"')),`${lang}: mode switches target the current destination card`);
  assert.match(atlas,/<label class="atlas-selector"><span class="sr-only">[^<]+<\/span>\s*<select data-destination>/,`${lang}: the destination picker has an accessible label`);
  assert.doesNotMatch(atlas,/Потяните, чтобы повернуть|Drag to rotate/i,`${lang}: obsolete drag instruction is absent`);
  assert.ok(!/<div\b[^>]*\bid="atlas-view"[^>]*\bhidden\b/.test(atlas),`${lang}: default pilot content is visible without JS`);
  assert.match(atlas,/^<section\b[^>]*\bdata-interface-reveal\b/,`${lang}: the globe participates in the retro reveal`);
  assert.match(atlas,/<canvas\b[^>]*\bid="market-globe"/,`${lang}: market section contains globe`);
  assert.ok(atlas.includes('id="atlas-detail"'),`${lang}: country description panel`);
  for(const group of ['markets','practices']) {
    assert.ok(atlas.includes(`data-atlas-group="${group}"`),`${lang}: selectable ${group} layer`);
    for(const item of c.roadmap[group]) {
      const detail=render.atlasDetail(c.roadmap,group,item,lang);
      assert.ok(detail.includes(render.esc(item.text)),`${lang}: selected description for ${item.id}`);
      if(group==='practices') assert.ok(detail.includes(render.esc(item.name)),`${lang}: selected institute name for ${item.id}`);
      const fallbackId=(group==='markets'?'market-':'practice-')+item.id;
      assert.ok(siteMap.includes(`id="${fallbackId}"`) && siteMap.includes(`href="regions/${item.id}.html?lang=${lang}"`),
        `${lang}: site map has a deep link and direct static page for ${item.id}`);
    }
  }
  const navigation=Array.from(atlas.matchAll(/<button\b[^>]*\bdata-atlas-(step="[^"]+"|reset)(?=[\s>])[^>]*>/g));
  assert.deepEqual(navigation.map(button=>button[1]),['step="-1"','reset','step="1"'],`${lang}: recenter control sits between the navigation arrows`);
  assert.ok(globeView<navigation[0].index,`${lang}: map controls follow the globe`);
  for (const market of c.roadmap.markets) {
    assert.ok(market.regions.every(region=>region in c.roadmap.regions),`${lang}: known regions for ${market.id}`);
    assert.ok(ids.includes(`market-${market.id}`),`${lang}: card for ${market.id}`);
  }
  assert.doesNotMatch(atlas,/<img\b[^>]*src="assets\/pilot-/,`${lang}: globe is the only map in the pilot`);
  assert.match(html,/<dialog[^>]+aria-labelledby="dialog-title"/,`${lang}: named native modal`);
  assert.match(html, /<h2 id="dialog-title" class="eyebrow" data-frame-type>/, `${lang}: project titles type in the modal with the shared heading style`);
  if (lang === 'ru') {
    assert.doesNotMatch(html, /Абхазия · Сухум/, 'The displayed pilot name is Abkhazia');
  }
  const fallback=html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1];
  assert.ok(fallback,`${lang}: project cards are available without JavaScript`);
  const destinations=new Map([...c.roadmap.pilot,...c.roadmap.markets].map(place=>[place.id,place]));
  const cards=c.projects.items.filter(p=>!p.projectId || p.projectId===p.id);
  for(const [market,place] of destinations) {
    const related=render.relatedProjects(c.projects.items,market,lang);
    const linked=Array.from(related.matchAll(/href="#project-([^"]+)"/g),m=>m[1]).sort();
    const expected=Array.from(cards.filter(p=>p.routes.some(r=>r.market===market)),p=>p.id).sort();
    assert.deepEqual(linked,expected,`${lang}/${market}: static list links to each relevant project once`);
    const projects=render.linkedProjects(c.projects.items,market);
    assert.deepEqual(Array.from(projects,p=>p.id).sort(),expected,`${lang}/${market}: interactive cards use the same market-specific selection`);
    const group=market===pilot.id?'pilot':'markets';
    const panel=render.interactiveDetail(c.roadmap,group,place,projects,lang);
    assert.ok(panel.includes(`class="region-projects-link" href="regions/${market}.html?lang=${lang}"`),
      `${lang}/${market}: every screen has a direct link to all projects`);
    assert.ok(panel.includes(`href="partnership.html?lang=${lang}&amp;region=${market}"`));
    assert.ok(panel.includes(render.atlasDetail(c.roadmap,group,place,lang)),`${lang}/${market}: the region description accompanies its projects`);
    assert.doesNotMatch(panel,/\s(?:inert|hidden)(?:\s|>)|related-drawer|data-related-(?:open|step)/,`${lang}/${market}: no extra action is needed to read the cards`);
    assert.equal((panel.match(/class="atlas-project-frame atlas-track-card"/g)||[]).length,expected.length,`${lang}/${market}: one independently tracked card per project`);
    for (const project of projects) {
      const selected=render.atlasDetail(c.roadmap,group,place,lang,project);
      assert.ok(selected.includes(`&amp;region=${market}&amp;project=${project.id}"`), 'The country action retains the title on small screens');
      const ordered=render.projectRoutes(c.roadmap,project,lang,null,market);
      assert.equal(ordered.match(/data-project-market="([^"]+)"/)[1],market);
      const frame=render.relatedFrame(project,market,lang);
      const route=project.routes.find(item=>item.market===market);
      const label=`${lang}/${market}/${project.id}`;
      assert.ok(panel.includes(frame) && frame.includes(`data-projects-market="${market}"`),`${label}: the full card is on the map`);
      assert.ok(frame.includes(project.thumb) && frame.includes(render.esc(project.title)) && frame.includes(`href="#project-${project.id}"`),`${label}: poster, title and details link`);
      assert.equal(frame.match(/<h3[^>]*><a[^>]*>([^<]*)<\/a><\/h3>/)?.[1],
        render.esc(project.title), `${label}: the title itself opens the project`);
      assert.ok(frame.includes(render.esc(route.kind)) && frame.includes(render.esc(route.reason)),`${label}: the distribution format and rationale are present`);
      assert.match(frame,/<p class="route-basis" data-frame-type>[^<]+<\/p>/,`${label}: the evidence status is typed`);
    }
  }
  for(const place of c.roadmap.practices) {
    const panel=render.interactiveDetail(c.roadmap,'practices',place,[],lang);
    assert.doesNotMatch(panel,/atlas-projects-tracker/,`${lang}/${place.id}: institutions have no empty project panel`);
  }
  for (const group of render.atlasGroups) {
    for (const place of c.roadmap[group]) {
      const label = `${lang}/${place.id}`;
      const file = `regions/${place.id}.html`;
      const heading = render.atlasDetail(c.roadmap, group, place, lang);
      assert.match(heading, /<h3 class="eyebrow"><a class="atlas-region-link" href="[^"]+" data-frame-type>/, `${label}: title is a real link in the shared heading style`);
      assert.ok(heading.includes(`href="${file}?lang=${lang}"`), `${label}: link preserves the language`);
      const profile = render.regionPage(c.roadmap, group, place, c.projects.items, lang);
      const built = localFile(file).toString('utf8');
      assert.ok(built.includes(profile), `${label}: generated profile contains region information and all projects`);
      assert.match(built, /src="\.\.\/assets\/region\.js\?v=[a-f\d]{10}"><\/script>/);
      assert.doesNotMatch(built, /cookie-dialog|site-resources|consent-pending/);
      if (lang === 'ru') assert.ok(built.includes(`<div id="app">${profile}</div>`), `${label}: Russian fallback`);
      const route = context.window.IRI_GLOBE.routeLabel(place.id, lang);
      assert.match(route, lang === 'ru' ? /^Москва → .+/ : /^Moscow → .+/);
      assert.ok(atlas.includes(`option value="${place.id}"`), `${label}: selectable by name`);
      const fragment = group === 'pilot' ? 'pilot' : (group === 'markets' ? 'market-' : 'practice-') + place.id;
      assert.ok(profile.includes(`href="../index.html?lang=${lang}#${fragment}"`) && ids.includes(fragment),
        `${label}: return link selects the same location on the globe`);
      assert.match(profile, /class="region-back"[^>]+><span aria-hidden="true">←<\/span> (?:Назад|Back)<\/a>/, `${label}: concise Back label`);
      const map = profile.match(/<figure class="region-map-figure">\s*(<img\b[^>]*\bclass="region-map"[^>]*>)\s*<\/figure>/)?.[1];
      assert.ok(map && map.includes(`data-region-map="${place.id}"`) && map.includes(`src="../assets/region-maps/${place.id}.svg`),
        `${label}: the profile references its bundled vector map`);
      assert.match(map, /\balt="[^"]+"/, `${label}: the map has alternative text`);
      assert.ok(map.includes('width="400"') && map.includes('height="260"'), `${label}: the map has intrinsic dimensions`);
      if (group !== 'practices') {
        assert.ok(profile.includes(`href="../index.html?lang=${lang}&amp;region=${place.id}#programme"`), `${label}: programme keeps the selected market`);
      }
      const regionParams = `lang=${lang}&region=${place.id}&from=${place.id}`;
      const regionLink = '../partnership.html?' + render.esc(regionParams);
      assert.ok(profile.slice(profile.indexOf('<nav id="site-map"')).includes(regionLink), `${label}: footer keeps the selected region`);
      const draft = terminal.context(lang, new URLSearchParams(regionParams));
      assert.equal(draft.country, place.market || place.name);
      assert.equal(draft.back, `regions/${place.id}.html?lang=${lang}`);
      if (group === 'practices') {
        const {sources} = context.window.IRI_INSTITUTES[place.id];
        const profileData = context.window.IRI_INSTITUTES[place.id][lang];
        const art = context.window.IRI_INSTITUTE_ART[place.id];
        const sourcesAt = profile.indexOf('<footer class="institute-footer">');
        const sitemapAt = profile.indexOf('<nav id="site-map"');
        assert.ok(sourcesAt > 0 && sitemapAt > sourcesAt, `${label}: the shared site map follows the sources footer`);
        assert.match(profile, /<details class="institute-sources" id="institute-sources">/, `${label}: sources expand on demand`);
        assert.doesNotMatch(profile, /terminal-earth|institute-drawing|institute-landmark/, `${label}: the flat map replaces standalone illustrations`);
        assert.ok(profile.includes(render.esc(art.title)), `${label}: ASCII title stays in the terminal`);
        for (const drawing of [art.title, art.outline]) assert.match(drawing, /^[ -~\n]+$/);
        assert.equal(profileData.sections.length, 5, `${label}: all five parts of the supplied profile`);
        const refs = new Set(Array.from(profile.matchAll(/data-institute-note\s+href="#source-(\d+)"/g), match => Number(match[1])));
        assert.deepEqual([...refs].sort((a,b) => a-b), Array.from(sources, (_, i) => i + 1), `${label}: every source is cited`);
        for (const [index, source] of sources.entries()) {
          assert.match(source.url, /^https:\/\//, `${label}: safe source URL`);
          assert.ok(profile.includes(`id="source-${index + 1}"`) &&
            profile.includes(`— URL: <a href="${render.esc(source.url)}">`), `${label}: source target and bibliography`);
          if (source.accessDate) assert.match(source.accessDate, /^\d{2}\.\d{2}\.\d{4}$/);
        }
      } else {
        assert.ok(profile.slice(0,profile.indexOf('<nav id="site-map"')).includes(regionLink), `${label}: screening link in country profile`);
        const expected = render.linkedProjects(c.projects.items, place.id);
        const links = Array.from(profile.matchAll(/href="#project-([^"]+)" data-region-project-open="([^"]+)"/g), match => [match[1], match[2]]);
        assert.deepEqual(links, Array.from(expected, project => [project.id, project.id]), `${label}: every project opens in the region`);
        assert.doesNotMatch(profile.split('<nav id="site-map"')[0], /href="\.\.\/index\.html[^"]*#project-/, `${label}: no project link redirects to the main page`);
        if (expected.length) assert.match(profile, /<dialog id="region-project-dialog"[^>]+aria-labelledby="region-project-dialog-title"/, `${label}: named project dialog`);
        for (const project of expected) {
          const entry = profile.match(new RegExp(`<article id="project-${project.id}" class="project-fallback" data-region-project-detail>[\\s\\S]*?</article>`))?.[0];
          assert.ok(entry?.includes(`href="../${project.image}"`) && entry.includes(render.esc(project.title)), `${label}/${project.id}: local fallback has its title and poster`);
          assert.ok(entry.includes(render.projectRoutes(c.roadmap,project,lang,place.id)), `${label}/${project.id}: all distribution details are available on the region page`);
          assert.ok(entry.includes(`href="#atlas-project-link-${project.id}"`), `${label}/${project.id}: fallback returns to its own frame`);
        }
      }
      for (const [, asset] of built.matchAll(/(?:src|href)="([^":#?][^":]*)"/g)) {
        const relative = asset.startsWith('../') ? asset.slice(3) : 'regions/' + asset;
        const bytes = localFile(relative);
        const version = new URLSearchParams(asset.split('?')[1]).get('v');
        if (version) assert.equal(version, createHash('sha256').update(bytes).digest('hex').slice(0,10), `${label}: current resource version`);
      }
    }
  }
  for(const [,tag] of html.matchAll(/<(img\b[^>]+)>/g)) assert.match(tag,/\balt="/,`${lang}: image alternative text present`);
  for(const p of c.projects.items) {
    const label=`${lang}/${p.id}`;
    assert.match(p.id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/,`${label}: stable public fragment`);
    assert.ok(p.title.trim(),`${label}: project title`);
    const reference=portfolio.find(item=>item.id===p.id);
    for (const key of ['projectId','image','thumb','width','height','thumbWidth']) {
      assert.equal(p[key],reference[key],`${label}: same ${key} across languages`);
    }
    const primary=c.projects.items.find(item=>item.id===(p.projectId || p.id));
    assert.ok(primary && (!primary.projectId || primary.projectId===primary.id),`${label}: project variant belongs to a canonical card`);
    const routes=primary.routes;
    assert.ok(Array.isArray(routes) && routes.length>0,`${label}: at least one distribution route`);
    const primaryRu=portfolio.find(item=>item.id===primary.id);
    assert.deepEqual(routeKeys(routes),routeKeys(primaryRu.routes),`${label}: published markets and status agree across languages`);
    assert.equal(new Set(routes.map(route=>route.market)).size,routes.length,`${label}: each destination appears once`);
    const card=fallback.match(new RegExp(`<article\\b[^>]*id="project-${p.id}"[^>]*>[\\s\\S]*?<\\/article>`))?.[0];
    assert.ok(card && card.includes(`href="${p.image}"`) && card.includes(render.esc(p.title)),`${label}: static card links to this poster variant`);
    const routeHtml=render.projectRoutes(c.roadmap,p,lang);
    assert.ok(card.includes(routeHtml),`${label}: the static card matches the interactive routes`);
    for(const route of routes) {
      const params = `lang=${lang}&region=${route.market}&project=${primary.id}`;
      assert.ok(routeHtml.includes('href="partnership.html?' + render.esc(params) + '"'),`${label}: screening request keeps project and country`);
      const draft = terminal.context(lang, new URLSearchParams(params));
      assert.equal(draft.project,primary.id);
      assert.equal(draft.format,'distribution');
      assert.equal(draft.country,destinations.get(route.market).name);
      assert.ok(destinations.has(route.market),`${label}: destination ${route.market} exists in the programme`);
      assert.ok(['proposal','evidence','hypothesis'].includes(route.basis),`${label}: route has a documented status`);
      const target=c.roadmap.markets.some(m=>m.id===route.market) ? `#market-${route.market}` : '#pilot';
      assert.ok(routeHtml.includes(`href="${target}"`) && routeHtml.includes(render.esc(destinations.get(route.market).name)),`${label}: public link to ${route.market}`);
      for (const key of ['kind','reason']) {
        assert.ok(typeof route[key]==='string' && route[key].trim(),`${label}/${route.market}: localised ${key}`);
        if(lang==='en') assert.doesNotMatch(route[key],/[А-Яа-яЁё]/u,`${label}/${route.market}: English ${key}`);
        assert.ok(routeHtml.includes(render.esc(route[key])),`${label}/${route.market}: visible ${key}`);
      }
    }
    for (const market of proposedMarkets[primary.id] || []) {
      assert.ok(routes.some(r=>r.market===market && r.basis==='proposal'),`${label}: the study proposes a release in ${market}`);
    }
    const observed=observedMarkets[primary.id];
    if(observed) assert.ok(routes.some(r=>r.market===observed && r.basis==='evidence'),`${label}: correctly classified case from ${observed}`);
    const full=webpSize(localFile(p.image)),thumb=webpSize(localFile(p.thumb));
    assert.equal(full.width,p.width,`${p.id}: declared image width`);
    assert.equal(full.height,p.height,`${p.id}: declared image height`);
    assert.equal(thumb.width,p.thumbWidth,`${p.id}: actual srcset width`);
    near(thumb.width/thumb.height,full.width/full.height,`${p.id}: thumbnail ratio`,.012);
    const anchor=scene.match(new RegExp(`<a class="scene-poster" id="scene-${p.id}"[\\s\\S]*?<\\/a>`))?.[0];
    assert.ok(anchor,`${lang}/${p.id}: stable scene focus target`);
    assert.ok(anchor.includes(`href="#project-${p.id}"`)&&anchor.includes(`data-project="${p.id}"`),`${label}: mosaic opens project card`);
    assert.ok(anchor.includes(`aria-label="${render.esc(p.title)}"`),`${lang}/${p.id}: accessible project title`);
    assert.ok(anchor.includes(`src="${p.thumb}"`),`${lang}/${p.id}: scene downloads thumbnail only`);
    assert.ok(anchor.includes(`data-full="${p.image}"`),`${label}: enlarging the cover can load the correct full-size image`);
    assert.ok(anchor.includes(`title="${render.esc(p.title)}"`),`${lang}/${p.id}: native project title without an overlay`);
    assert.ok(!scene.includes(`src="${p.image}"`)&&!scene.includes(`srcset="${p.image}`),`${lang}/${p.id}: full poster deferred until opening`);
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
  const map = context.window.IRI_POSTER_MAP;
  const overview = {x:0, y:0, scale:1};
  const point = {x:width*.37, y:height*.64};
  const zoom = map.zoomAt(layout, overview, 2.5, point);
  near(zoom.x + zoom.scale*point.x, point.x, label + ': pointer anchor X');
  near(zoom.y + zoom.scale*point.y, point.y, label + ': pointer anchor Y');
  const moved = map.zoomAt(layout, zoom, 1, point, {x:point.x+14,y:point.y-20});
  near(moved.x - zoom.x, 14, label + ': drag X');
  near(moved.y - zoom.y, -20, label + ': drag Y');
  for (const tile of layout.tiles) {
    const target = map.frameTile(layout, tile);
    near((tile.x + tile.width/2)*target.scale + target.x, width/2, label + ': centred project X');
    near((tile.y + tile.height/2)*target.scale + target.y, height/2, label + ': centred project Y');
    assert.ok(target.scale >= 1 && tile.width*target.scale <= width && tile.height*target.scale <= height,
      label + ': full poster fits the viewport when found by name or shuffled');
  }
  const extreme = map.bounded(layout, 3, 50000, -50000);
  assert.ok(extreme.x <= width*.5 && extreme.y+height*extreme.scale >= height*.5, label + ': bounded panning');
  assert.equal(map.zoomAt(layout, overview, 500, point).scale, 8);
  assert.equal(map.zoomAt(layout, overview, .001, point).scale, .75);
  const posesAt=(progress,appearance)=>items.map((_,i)=>cinema.pose(layout,i,progress,appearance));
  const empty=posesAt(0,0);
  assert.ok(empty.every(p=>p.opacity===0),`${label}: poster geometry supports an empty field`);
  const scattered=posesAt(0,1).filter(p=>p.opacity>0);
  assert.ok(scattered.length>=3 && Math.max(...scattered.map(p=>p.width))>1.5*Math.min(...scattered.map(p=>p.width)),`${label}: opening poster sizes vary`);
  const first=cinema.frame(layout,0);
  assert.ok(first.gridOpacity>0 && !first.interfaceVisible && first.logoOpacity===0 && first.copyProgress===0,`${label}: idle poster view has a grid and hides the hero interface`);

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
  // At the reference camera, the separate world-space planes must project onto
  // their precise original tile, regardless of subject size or assigned depth.
  const {planes, focalLength} = layout;
  assert.ok(focalLength > 0 && planes.length === items.length, `${label}: every poster has a perspective plane`);
  for (const [i, plane] of planes.entries()) {
    const tile = layout.tiles[i];
    assert.ok(plane.distance > 0, `${label}: poster ${i} lies in front of the reference camera`);
    const projection = focalLength / plane.distance;
    near(width/2 + (plane.x - plane.width/2)*projection, tile.x, `${label}: compensated left edge ${i}`);
    near(height/2 + (plane.y - plane.height/2)*projection, tile.y, `${label}: compensated top edge ${i}`);
    near(plane.width*projection, tile.width, `${label}: compensated width ${i}`);
    near(plane.height*projection, tile.height, `${label}: compensated height ${i}`);
  }
  const byDistance = planes.map((_, i) => i).sort((a,b) => planes[a].distance - planes[b].distance);
  const nearest = byDistance[0], farthest = byDistance.at(-1);
  let frontScale = 1, backScale = 1;
  for (let step = 0; step <= 20; step++) {
    const progress = cinema.wallStop * (1 - step/20);
    const projected = posesAt(progress, 1);
    const eye = cinema.posterCamera(layout, progress);
    for (const [i, p] of projected.entries()) {
      const plane = planes[i];
      const projection = eye.lens / (plane.distance - eye.z);
      near(p.x + p.width/2, width/2 + (plane.x - eye.x)*projection,
        `${label}: poster ${i} tracks the moving eye horizontally`);
      near(p.y + p.height/2, height/2 + (plane.y - eye.y)*projection,
        `${label}: poster ${i} tracks the moving eye vertically`);
      near(p.width, plane.width*projection, `${label}: poster ${i} keeps its physical size while the eye moves`);
      near(p.opacity, 1, `${label}: poster ${i} stays present as the wall separates`);
      near(p.width/layout.tiles[i].width, p.height/layout.tiles[i].height,
        `${label}: depth projects poster ${i} uniformly in both dimensions`);
    }
    const front = projected[nearest], back = projected[farthest];
    assert.ok(front.layer > back.layer, `${label}: foreground draws over background`);
    const nextFront = front.width / layout.tiles[nearest].width;
    const nextBack = back.width / layout.tiles[farthest].width;
    assert.ok(nextFront >= frontScale - 1e-6 && nextBack <= backScale + 1e-6,
      `${label}: the same dolly reveals depth in one direction`);
    frontScale = nextFront;
    backScale = nextBack;
  }
  assert.ok(frontScale > 1.2 && backScale < .85, `${label}: near and far posters separate visibly in scale`);
  // Sample empty screen space, allowing the closest posters to cross the frame.
  const floating = posesAt(0, 1);
  let gap = false;
  for (let row = 0; row < 20 && !gap; row++) {
    for (let column = 0; column < 20 && !gap; column++) {
      const x = width * (column + .5)/20, y = height * (row + .5)/20;
      gap = !floating.some(p => p.x <= x && x < p.x + p.width && p.y <= y && y < p.y + p.height);
    }
  }
  assert.ok(gap, `${label}: background is visible through the separated wall`);
  const onScreen = floating.filter(p => p.x + p.width > 0 && p.x < width && p.y + p.height > 0 && p.y < height);
  assert.ok(onScreen.length >= 3 && Math.max(...onScreen.map(p => p.width)) > 1.5*Math.min(...onScreen.map(p => p.width)),
    `${label}: multiple floating posters of distinct sizes stay in view`);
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

// The opening clock drives the globe, wordmark and inverse poster zoom without scroll.
const {openingDuration} = cinema;
assert.ok(Number.isFinite(openingDuration) && openingDuration > 0, 'Opening has a finite duration');
const moscow = {lon:37.6173, lat:55.7558};
const noop = () => {};
const mapCtx = {
  save:noop, restore:noop, beginPath:noop, closePath:noop, moveTo:noop, lineTo:noop,
  arc:noop, clip:noop, stroke:noop, fill:noop, setLineDash:noop, rect:noop,
  fillRect:noop, createRadialGradient:() => ({addColorStop:noop})
};

function boundaryTime(starts) {
  let lo = 0, hi = openingDuration;
  assert.ok(!starts(lo) && starts(hi), 'Both sides of the phase boundary exist');
  while (hi - lo > 1e-6) {
    const mid = (lo + hi) / 2;
    if (starts(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

// Measure the geometry the viewer sees, including the poster layer's outer transform.
function markBounds(view, shot) {
  if (!shot.frame) {
    const city = context.window.IRI_GLOBE.drawIntro(mapCtx, shot.globe);
    const w = shot.markWidth, h = w * 80/228;
    return [city.x - w/2, city.y - h/2, w, h];
  }
  const {logo, camera, logoOpacity} = shot.frame;
  if (logoOpacity > 0) return [logo.x, logo.y, logo.width, logo.height];
  const pitch = Math.max(view.width, view.height) * camera.scale;
  const w = logo.width * pitch, h = logo.height * pitch;
  const x = camera.x + view.width * camera.scale/2 - cinema.focus.x * w;
  const y = camera.y + view.height * camera.scale/2 - cinema.focus.y * h;
  return [x, y, w, h];
}

function projectedTiles(view, shot) {
  const {camera} = shot.frame;
  return view.tiles.flatMap((_, i) => {
    const p = cinema.pose(view, i, shot.posterProgress);
    return [camera.x + p.x * camera.scale, camera.y + p.y * camera.scale,
      p.width * camera.scale, p.height * camera.scale];
  });
}

function checkMovingJoin(sample, time, label) {
  const displacement = (a,b) => Math.max(...a.map((value,i) => Math.abs(value-b[i])));
  const before = sample(time - .001), after = sample(time + .001);
  assert.ok(displacement(before, after) < .02, label + ': subframe handoff has no visible jump');
  const frameMs = 1000 / 60;
  assert.ok(displacement(sample(time - frameMs), before) > .1, label + ': motion enters the join');
  assert.ok(displacement(after, sample(time + frameMs)) > .1, label + ': motion leaves the join');
  // One-millisecond displacements approximate the signed screen velocity of
  // each edge. A sharp turn or speed change can be visible even at equal bounds.
  const left = sample(time - 1), middle = sample(time), right = sample(time + 1);
  const incoming = middle.map((value,i) => value-left[i]);
  const outgoing = right.map((value,i) => value-middle[i]);
  const peak = Math.max(displacement(left,middle), displacement(middle,right));
  assert.ok(displacement(incoming,outgoing) < peak * .1, label + ': edge velocities agree through the join');
}

for (const [width, height] of viewports) {
  const view = cinema.layout(items, width, height);
  const label = `${width}×${height}`;
  const at = ms => cinema.opening(view, ms);
  const frames = Array.from({length: 241}, (_, i) => at(openingDuration * i / 240));
  const markTime = boundaryTime(ms => at(ms).frame !== null);
  const wallTime = boundaryTime(ms => at(ms).posterProgress < cinema.wallStop);
  assert.ok(markTime < wallTime, label + ': geographic approach precedes the assembled wall');
  const initial = frames[0], arrival = at(markTime - .001), final = frames.at(-1);
  assert.ok(initial.globe.opacity > 0 && initial.globe.radius * 2 <= Math.min(width,height),
    `${label}: the visible opening globe fits the viewport`);
  assert.ok(Math.abs(initial.globe.lon - moscow.lon) > 10, `${label}: a real turn precedes the Moscow close-up`);
  assert.ok(arrival.globe.radius > initial.globe.radius * 2, `${label}: the geographic camera zooms in`);
  assert.ok(frames.some(f => f.frame === null && f.globe.opacity > .1 && f.markOpacity > .1),
    `${label}: the city mark becomes visible on the globe`);
  near(arrival.globe.lon, moscow.lon, `${label}: destination longitude`, .01);
  near(arrival.globe.lat, moscow.lat, `${label}: destination latitude`, .01);
  assert.ok(arrival.markOpacity > .99, `${label}: city mark is fully visible approaching the handoff`);
  checkMovingJoin(ms => markBounds(view, at(ms)), markTime, label + ': Moscow to wordmark');
  let previousPitch = 0;
  for (const {frame, posterProgress} of frames) {
    if (!frame || posterProgress < cinema.wallStop) continue;
    const pitch = frame.camera.scale * Math.max(width,height);
    assert.ok(pitch > previousPitch, `${label}: the logo pixel enlarges in every sampled zoom frame`);
    previousPitch = pitch;
  }
  const tiled = projectedTiles(view, at(wallTime));
  const wall = view.tiles.flatMap(p => [p.x, p.y, p.width, p.height]);
  wall.forEach((value,i) => near(tiled[i], value, label + ': the zoom passes through the exact wall', .01));
  checkMovingJoin(ms => projectedTiles(view, at(ms)), wallTime, label + ': wall to perspective');

  near(final.globe.opacity, 0, `${label}: no globe behind the resting posters`);
  assert.deepEqual(final.frame, cinema.frame(view, 0), `${label}: final camera matches the first scroll frame`);
  for (let i = 0; i < items.length; i++) {
    assert.deepEqual(cinema.pose(view, i, final.posterProgress), cinema.pose(view, i, 0),
      `${label}: no jump in the position, size or opacity of poster ${i} on first scroll`);
  }
}

// The returned point is what anchors the IRI mark. Use an arbitrary camera centre
// so an implementation which simply returns the centre of the viewport cannot pass.
const sampleCamera = {width:700,height:350,x:301,y:164,radius:150,lon:moscow.lon,lat:moscow.lat};
const drawCity = changes => context.window.IRI_GLOBE.drawIntro(mapCtx, {...sampleCamera, ...changes});
const centeredCity = drawCity({});
near(centeredCity.x, sampleCamera.x, 'Moscow projects to the geographic centre on arrival');
near(centeredCity.y, sampleCamera.y, 'Moscow projects to the geographic centre on arrival');
assert.ok(centeredCity.visible, 'Moscow is on the near hemisphere');
const east = drawCity({lon:moscow.lon - 20});
assert.ok(east.visible && east.x > sampleCamera.x, 'The same mark visibly tracks the city during rotation');
assert.equal(drawCity({lon:moscow.lon - 180, lat:-moscow.lat}).visible, false,
  'The city mark is hidden on the far hemisphere');

const index=read('index.html');
const partnership=read('partnership.html');
const privacy=read('privacy.html');
for (const lang of ['ru', 'en']) {
  const markup = context.window.IRI_PRIVACY.page(lang);
  assert.ok(privacy.includes(markup), `${lang}: generated policy has localized public copy`);
  assert.ok(markup.includes('Google Apps Script') && markup.includes('demo@example.org'));
  assert.doesNotMatch(markup,/iri-cookie-choice|localStorage/);
  assert.ok(markup.includes(`href="privacy.html?lang=${lang}" aria-current="page"`), `${lang}: the site map marks the policy as current`);
}
assert.ok(privacy.includes(`<div id="app">${context.window.IRI_PRIVACY.page('ru')}</div>`), 'The policy is visible without JavaScript');
assert.doesNotMatch(privacy, /id="site-resources"|consent-pending/, 'The policy loads before any cookie choice');
const contactEmail=context.window.IRI_CONTACT.email;
assert.ok(partnership.includes(`<div id="app">${terminal.page('ru',contactEmail)}</div>`),
  'Rebuild partnership.html after editing the form');
for (const lang of ['ru', 'en']) {
  const page=terminal.page(lang,contactEmail,true);
  for(const name of ['format','country','project','email','message','consent']) assert.ok(page.includes(`name="${name}"`));
  assert.ok(page.includes(`href="index.html?lang=${lang}#transmission"`));
  for(const option of content[lang].partnership.formats) assert.ok(page.includes(`value="${option.id}"`));
  assert.match(page, /id="request-form" method="post"/);
  assert.match(page, /id="request-receipt"[^>]*hidden/);
  assert.ok(page.includes(`href="privacy.html?lang=${lang}"`));
  assert.doesNotMatch(page, /mailto:|платформ|platform/i);
  assert.ok(page.includes('class="region-back"'));
}
assert.equal(terminal.endpointFor('api/requests', 'https://example.github.io/repo/partnership.html'), null);
assert.equal(terminal.endpointFor('api/requests', 'http://127.0.0.1:8765/partnership.html'), 'http://127.0.0.1:8765/api/requests');
const scriptOrder=Array.from(index.matchAll(/<script\b[^>]*src="assets\/([^"?]+)/g),m=>m[1]);
for(const source of ['geometry.js','world.js','globe.js','intro-geometry.js','poster-map.js','intro.js','interface-reveal.js','signoff.js']) {
  assert.ok(scriptOrder.includes(source) && scriptOrder.indexOf(source)<scriptOrder.indexOf('app.js'),`The built page loads ${source} before initialising the page`);
}
assert.ok(index.includes(`<div id="app">${render.page('ru')}</div>`),'Rebuild index.html after changing content/render');
assert.match(index,/<html lang="ru">/);
assert.doesNotMatch(index+partnership+privacy, /cookie-dialog|consent-pending|site-resources|consent\.js/);
assert.match(read('assets/intro.css'),/--track-height: calc\(250svh[\s\S]*?position:\s*sticky/);
assert.match(read('assets/intro.js'),/const duration = 3200;/);
for (const [,tag,asset] of (index+partnership+privacy).matchAll(/<((?:script|link)\b[^>]*?)(?:src|href)="([^"]+)"/g)) {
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
assert.match(css,/\.project-fallback:target\s*\{[^}]*display\s*:\s*block/,'A project deep link exposes the selected article without JavaScript');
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
for(const file of ['crt.css','logo-crt.css','signoff.css']) {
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
assert.doesNotMatch(read('assets/intro.js'),/\.srcset\s*=\s*link\.href/,'Enlarging a poster must not request the project-card fragment as an image');
const {greenExposure,phosphorGreen}=sampleRenderer('intro.js',
  ['greenExposure','phosphorGreen'], {window:{IRI_INTRO_GEOMETRY:cinema}});
assert.equal(phosphorGreen,accent,'The poster pixel resolves into the same green as the IRI mark');
near(greenExposure(1),1,'The single-pixel poster tile takes on the full green exposure');
near(greenExposure(500),0,'The full-size mosaic retains the source poster colours');
let previousExposure=0;
for(let pitch=50;pitch>=1;pitch-=.5) {
  const value=greenExposure(pitch);
  assert.ok(value>=previousExposure && value<=1,'The original tile gains colour continuously during zoom-out');
  previousExposure=value;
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
console.log(`PASS: RU/EN markup, anchors, ${posterIds.length} posters/${posterIds.length*2} WebP assets, dimensions, ${poseSamples} animation poses, and desktop/mobile layouts at 10 sizes (including 375/390px and landscape).`);
console.log(`PASS: ${originals.length} bilingual project cards and market-specific screening links with matching distribution formats and evidence status.`);
console.log(`PASS: current static build and local runtime assets (${(totalBytes/1024/1024).toFixed(2)} MiB).`);
console.log('PASS: pointer-centred zoom, bounded panning, search and shuffle framing for every cover, and flat footer navigation in RU/EN.');
console.log('PASS: exact wall projection from distinct depths, perspective scaling and visible gaps across ten viewports.');
console.log('PASS: Moscow approach, moving wordmark and wall handoffs, continuous zoom and final camera frame at ten viewport sizes.');
console.log(`PASS: default Sukhum pilot, ${mapEntries.length} bilingual globe destinations, ${checkedCountries.size} distinct country boundaries, market stripes and institute dots.`);
console.log(`PASS: ${mapEntries.length} high-resolution SVG maps and bilingual region pages with links to the globe.`);
console.log('PASS: pilot title card and project index, four partnership actions, request context, confirmation and sign-off links in RU/EN.');
console.log('Scope: source/geometry/asset verification; browser rendering and interactive behaviour still require browser inspection.');
