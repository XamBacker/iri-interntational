import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = vm.createContext({window: {}});
for (const file of ['assets/content.js', 'assets/site-map.js', 'assets/signoff.js', 'assets/render.js', 'assets/terminal-art.js',
  'assets/partnership.js', 'assets/institutes.js', 'assets/institute-art.js', 'scripts/institute-page.js', 'scripts/privacy-page.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename: file});
}
const {IRI_CONTENT, IRI_RENDER} = context.window;
const {esc, page} = IRI_RENDER;
const {title, description, imageAlt} = IRI_CONTENT.ru.meta;

const publicUrl = process.env.IRI_PUBLIC_URL ? new URL(process.env.IRI_PUBLIC_URL) : null;
if (publicUrl) {
  if (publicUrl.protocol !== 'https:' || publicUrl.search || publicUrl.hash || publicUrl.username || publicUrl.password) {
    throw new Error('IRI_PUBLIC_URL must be a public HTTPS page or directory without credentials, a query or a fragment.');
  }
  if (!/(?:\/|\.html)$/i.test(publicUrl.pathname)) publicUrl.pathname += '/';
}
const imagePath = 'assets/share.jpg';
const imageUrl = publicUrl ? new URL(imagePath, publicUrl).href : imagePath;
const canonical = publicUrl
  ? `<link rel="canonical" href="${esc(publicUrl.href)}">
      <meta property="og:url" content="${esc(publicUrl.href)}">`
  : '';
const asset = file => {
  const hash = createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
  return file + '?v=' + hash.slice(0, 10);
};

const stylesFor = (files, prefix = '') => files.map(file => `<link rel="stylesheet" href="${prefix}${asset('assets/' + file)}">`).join('\n    ');
const scriptsFor = (files, prefix = '') => files.map(file => `<script src="${prefix}${asset('assets/' + file)}"></script>`).join('\n    ');
const styles = stylesFor(['intro.css', 'poster-map.css', 'reveal.css', 'crt.css', 'logo-crt.css', 'phosphor.css', 'programme.css', 'signoff.css']);
const scripts = scriptsFor(['content.js', 'geometry.js', 'intro-geometry.js', 'poster-map.js', 'intro.js', 'interface-reveal.js',
  'world.js', 'globe.js', 'signoff.js', 'render.js', 'app.js']);

function pageHead(pageStyles, prefix = '') {
  return `<link rel="stylesheet" href="${prefix}${asset('assets/site.css')}">
  ${pageStyles}`;
}

// The public web app address is safe to embed. Sheet IDs and credentials stay server-side.
const endpointFile = path.join(root, '..', 'server', 'endpoint.txt');
const endpoint = process.env.IRI_REQUESTS_URL ||
  (fs.existsSync(endpointFile) && fs.readFileSync(endpointFile, 'utf8').trim()) || 'api/requests';
if (endpoint !== 'api/requests' && !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint)) {
  throw new Error('IRI_REQUESTS_URL must be the deployed Google Apps Script /exec URL.');
}

fs.writeFileSync(path.join(root, 'index.html'), `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#121311">
  <meta name="description" content="${esc(description)}">
  <title>${esc(title)}</title>
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="ИРИ">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${esc(imageUrl)}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(imageAlt)}">
  ${canonical}
  ${pageHead(styles)}
</head>
<body class="quiet">
  <div id="app">${page('ru')}</div>
  ${scripts}
  <noscript><style>
    .controls{display:none}
    .site-header{position:relative}
    html{scroll-padding-top:20px}
  </style></noscript>
</body>
</html>
`);
const {IRI_CONTACT, IRI_PARTNERSHIP} = context.window;
const partnerStyles = stylesFor(['phosphor.css', 'partnership.css']);
const partnerScripts = scriptsFor(['content.js', 'terminal-art.js', 'partnership.js']);
const partnerPage = IRI_PARTNERSHIP.page('ru', IRI_CONTACT.email);
fs.writeFileSync(path.join(root, 'partnership.html'), `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#121311">
  <title>${esc(IRI_PARTNERSHIP.labels.ru.title)} · ИРИ</title>
  ${pageHead(partnerStyles)}
</head>
<body class="partnership-page" data-endpoint="${esc(endpoint)}">
  <div id="app">${partnerPage}</div>
  ${partnerScripts}
</body>
</html>
`);
const privacy = context.window.IRI_PRIVACY;
const privacyTitle = lang => privacy.copy[lang].title + (lang === 'ru' ? ' · ИРИ' : ' · IRI');
fs.writeFileSync(path.join(root, 'privacy.html'), `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#121311">
  <title>${esc(privacyTitle('ru'))}</title>
  <meta name="description" content="${esc(privacy.copy.ru.intro)}">
  <meta property="og:title" content="${esc(privacyTitle('ru'))}">
  <meta property="og:description" content="${esc(privacy.copy.ru.intro)}">
  <meta property="og:locale" content="ru_RU">
  <link rel="stylesheet" href="${asset('assets/site.css')}">
  ${stylesFor(['phosphor.css', 'partnership.css', 'institute.css', 'site-map.css'])}
  <script defer src="${asset('assets/region.js')}"></script>
</head>
<body class="partnership-page institute-page">
  <div id="app">${privacy.page('ru')}</div>
  <template id="region-en" data-title="${esc(privacyTitle('en'))}" data-description="${esc(privacy.copy.en.intro)}">${privacy.page('en')}</template>
</body>
</html>
`);
const regionScripts = scriptsFor(['interface-reveal.js', 'region-project.js', 'region.js'], '../');
const instituteScripts = scriptsFor(['region.js'], '../');
const regionStyles = stylesFor(['reveal.css', 'region-map.css', 'site-map.css'], '../');
const instituteStyles = stylesFor(['phosphor.css', 'partnership.css', 'institute.css', 'region-map.css', 'site-map.css'], '../');
const regionDir = path.join(root, 'regions');
fs.mkdirSync(regionDir, {recursive: true});
for (const group of IRI_RENDER.atlasGroups) {
  for (const place of IRI_CONTENT.ru.roadmap[group]) {
    fs.accessSync(path.join(root, 'assets', 'region-maps', place.id + '.svg'), fs.constants.R_OK);
    const institute = group === 'practices' ? context.window.IRI_INSTITUTES[place.id] : null;
    const pageStyles = institute ? instituteStyles : regionStyles;
    const filename = place.id + '.html';
    const profiles = ['ru', 'en'].map(lang => {
      const {roadmap, projects} = IRI_CONTENT[lang];
      const profile = roadmap[group].find(item => item.id === place.id);
      if (!profile) throw new Error(`Missing ${lang} profile for ${place.id}`);
      return {
        lang, title: (institute ? institute[lang].title : IRI_RENDER.regionName(group, profile)) +
          (lang === 'ru' ? ' · ИРИ' : ' · IRI'),
        description: profile.text, markup: IRI_RENDER.regionPage(roadmap, group, profile, projects.items, lang)
      };
    });
    const [ru] = profiles;
    const url = publicUrl ? esc(new URL('regions/' + filename, publicUrl).href) : '';
    fs.writeFileSync(path.join(regionDir, filename), `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#121311">
  <title>${esc(ru.title)}</title>
  <meta name="description" content="${esc(ru.description)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:title" content="${esc(ru.title)}">
  <meta property="og:description" content="${esc(ru.description)}">
  ${url ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">` : ''}
  ${pageHead(pageStyles, '../')}
</head>
<body class="${institute ? 'partnership-page institute-page' : 'region-page'}">
  <div id="app">${ru.markup}</div>
  ${profiles.slice(1).map(profile => `<template id="region-${profile.lang}" data-title="${esc(profile.title)}" data-description="${esc(profile.description)}">${profile.markup}</template>`).join('\n  ')}
  ${institute ? instituteScripts : regionScripts}
</body>
</html>
`);
  }
}
console.log('Built index.html, partnership.html, privacy.html and the region pages.');
