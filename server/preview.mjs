// Local, loopback-only demo. It uses the same validator and column order as Google Sheets.
// The test table is outside the static site. No request data is served over HTTP.
import {createServer} from 'node:http';
import {readFileSync, realpathSync, statSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {extname, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';

const root = realpathSync(fileURLToPath(new URL('../docs', import.meta.url)));
const code = readFileSync(new URL('Code.gs', import.meta.url), 'utf8');
const {parseRequest_, requestRow_, headers} = vm.runInNewContext(code + '\n({parseRequest_, requestRow_, headers})');
const directory = mkdtempSync(join(tmpdir(), 'iri-preview-'));
const file = join(directory, 'requests.sqlite');
const db = new DatabaseSync(file);
db.exec('CREATE TABLE "Заявки" (' + headers.map(h => '"' + h + '" TEXT').join(',') + ', PRIMARY KEY ("ID заявки"))');
const insert = db.prepare('INSERT OR IGNORE INTO "Заявки" VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp',
  '.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};

const server = createServer(async (req,res) => {
  function respond(status, body, type = 'application/json') {
    res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(body);
  }
  const bad = status => respond(status, '{"ok":false}');
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    if (req.headers.host !== new URL(origin).host) return bad(403);
    const path = decodeURIComponent(new URL(req.url, origin).pathname);
    if (req.method === 'POST' && path === '/api/requests') {
      if (req.headers.origin && req.headers.origin !== origin) return bad(403);
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 12000) return bad(413);
      }
      const data = parseRequest_(body);
      if (!data) return bad(400);
      const stamp = new Date().toLocaleString('ru-RU', {timeZone:'Europe/Moscow'});
      insert.run(...requestRow_(data, stamp));
      return respond(200, JSON.stringify({ok:true, id:data.id}));
    }
    if (!['GET','HEAD'].includes(req.method)) return bad(405);
    const asset = realpathSync(join(root, path === '/' ? 'index.html' : path));
    const type = types[extname(asset)];
    if (!asset.startsWith(root + sep) || !type || !statSync(asset).isFile()) return bad(404);
    const page = asset === join(root, 'partnership.html')
      ? readFileSync(asset, 'utf8').replace(/data-endpoint="[^"]*"/, 'data-endpoint="api/requests"')
      : readFileSync(asset);
    respond(200, page, type);
  } catch { bad(req.method === 'POST' ? 500 : 404); }
});
server.listen(Number(process.env.PORT || 8765), '127.0.0.1', () => {
  console.log('Локальный прототип — http://127.0.0.1:' + server.address().port + '/');
  console.log('Временная таблица тестовых заявок — ' + file);
});
