import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = vm.createContext({window: {}});
for (const file of ['content.js', 'render.js', 'terminal-robot.js', 'partnership.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'assets', file), 'utf8'), context);
}
const {IRI_CONTENT, IRI_RENDER} = context.window;
const {esc, page, cookieChoices} = IRI_RENDER;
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

const stylesFor = files => files.map(file => `<link rel="stylesheet" href="${asset('assets/' + file)}">`).join('\n    ');
const scriptsFor = files => files.map(file => `<script src="${asset('assets/' + file)}"></script>`).join('\n    ');
const styles = stylesFor(['intro.css', 'reveal.css', 'crt.css', 'logo-crt.css']);
const scripts = scriptsFor(['content.js', 'geometry.js', 'intro-geometry.js', 'intro.js', 'interface-reveal.js',
  'world.js', 'globe.js', 'render.js', 'app.js']);

function gateHead(pageStyles) {
  return `<script>document.documentElement.classList.add('consent-pending');</script>
  <link rel="stylesheet" href="${asset('assets/site.css')}">
  <noscript>${pageStyles}</noscript>
  <script defer src="${asset('assets/consent.js')}"></script>`;
}

function gateBody(pageStyles, pageScripts, pageMarkup) {
  return `<dialog id="cookie-dialog" aria-labelledby="cookie-title" aria-describedby="cookie-description">${cookieChoices('ru')}</dialog>
  <template id="cookie-en">${cookieChoices('en')}</template>
  <template id="site-resources">${pageStyles}
    ${pageScripts}
  </template>
  <div id="app"><noscript>${pageMarkup.replace(/<\/?noscript>/g, '')}</noscript></div>`;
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
  ${gateHead(styles)}
</head>
<body class="quiet">
  ${gateBody(styles, scripts, page('ru'))}
  <noscript><style>
    .controls{display:none}
    .site-header{position:relative}
    html{scroll-padding-top:20px}
  </style></noscript>
</body>
</html>
`);
const {IRI_CONTACT, IRI_PARTNERSHIP} = context.window;
const partnerStyles = stylesFor(['partnership.css']);
const partnerScripts = scriptsFor(['terminal-robot.js', 'partnership.js']);
const partnerSubject = IRI_CONTENT.ru.contact.subject;
const partnerPage = IRI_PARTNERSHIP.page('ru', IRI_CONTACT.email);
fs.writeFileSync(path.join(root, 'partnership.html'), `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#121311">
  <title>${esc(IRI_PARTNERSHIP.labels.ru.title)} · ИРИ</title>
  ${gateHead(partnerStyles)}
</head>
<body class="partnership-page" data-contact-email="${esc(IRI_CONTACT.email)}" data-subject-ru="${esc(partnerSubject)}" data-subject-en="${esc(IRI_CONTENT.en.contact.subject)}">
  ${gateBody(partnerStyles, partnerScripts, partnerPage)}
</body>
</html>
`);
console.log(publicUrl ? 'Built index.html with absolute social preview URLs, and partnership.html.' : 'Built index.html and partnership.html for local preview.');
