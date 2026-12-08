import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = vm.createContext({window: {}});
for (const file of ['content.js', 'render.js']) {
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

const styles = ['intro.css', 'reveal.css', 'crt.css', 'logo-crt.css']
  .map(file => `<link rel="stylesheet" href="${asset('assets/' + file)}">`).join('\n    ');
const scripts = ['content.js', 'geometry.js', 'intro-geometry.js', 'intro.js', 'interface-reveal.js',
  'world.js', 'globe.js', 'render.js', 'app.js']
  .map(file => `<script src="${asset('assets/' + file)}"></script>`).join('\n    ');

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
  <script>document.documentElement.classList.add('consent-pending');</script>
  <link rel="stylesheet" href="${asset('assets/site.css')}">
  <noscript>${styles}</noscript>
  <script defer src="${asset('assets/consent.js')}"></script>
</head>
<body class="quiet">
  <dialog id="cookie-dialog" aria-labelledby="cookie-title" aria-describedby="cookie-description">${cookieChoices('ru')}</dialog>
  <template id="cookie-en">${cookieChoices('en')}</template>
  <template id="site-resources">${styles}
    ${scripts}
  </template>
  <div id="app"><noscript>${page('ru').replace(/<\/?noscript>/g, '')}</noscript></div>
  <noscript><style>
    .controls{display:none}
    .site-header{position:relative}
    html{scroll-padding-top:20px}
  </style></noscript>
</body>
</html>
`);
console.log(publicUrl ? 'Built site/index.html with absolute social preview URLs.' : 'Built site/index.html for local preview.');
