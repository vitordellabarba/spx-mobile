const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Sessão SPX em memória (atualizada pelo botão "Conectar Sessão" na tela)
let spxSession = {
  cookie: process.env.SPX_COOKIE || '',
  csrf: process.env.SPX_CSRF || '',
  updatedAt: null
};

function parseCookieInput(raw) {
  let cookie = String(raw || '').trim();
  // Se o usuário colar um "Copy as cURL" inteiro do Chrome, extrai o header Cookie automaticamente
  const curlMatch = cookie.match(/(?:-H|--header)\s+['"]cookie:\s*([^'"]+)['"]/i)
    || cookie.match(/(?:-b|--cookie)\s+['"]([^'"]+)['"]/i);
  if (curlMatch) {
    cookie = curlMatch[1].trim();
  } else {
    cookie = cookie.replace(/^cookie:\s*/i, '').trim();
  }
  const csrfMatch = cookie.match(/(?:^|;\s*)(?:csrftoken|CSRF_TOKEN)=([^;]+)/i);
  const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1].trim()) : '';
  return { cookie, csrf };
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Arquivo não encontrado');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  if (urlPath === '/' || urlPath === '/index.html') {
    serveFile(res, path.join(PUBLIC_DIR, 'index.html'), 'text/html; charset=utf-8');
    return;
  }

  if (urlPath === '/spx_mobile_suite_v6.js') {
    serveFile(res, path.join(PUBLIC_DIR, 'spx_mobile_suite_v6.js'), 'application/javascript; charset=utf-8');
    return;
  }

  if (urlPath === '/api/session/status' && req.method === 'GET') {
    sendJson(res, 200, {
      connected: Boolean(spxSession.cookie),
      hasCsrf: Boolean(spxSession.csrf),
      updatedAt: spxSession.updatedAt
    });
    return;
  }

  if (urlPath === '/api/session' && req.method === 'POST') {
    try {
      const raw = (await readBody(req)).toString('utf8');
      const json = JSON.parse(raw || '{}');
      const parsed = parseCookieInput(json.cookie || '');
      if (!parsed.cookie) {
        sendJson(res, 400, { ok: false, error: 'Cookie vazio ou inválido.' });
        return;
      }
      spxSession = {
        cookie: parsed.cookie,
        csrf: json.csrf || parsed.csrf || '',
        updatedAt: new Date().toISOString()
      };
      sendJson(res, 200, { ok: true, hasCsrf: Boolean(spxSession.csrf), updatedAt: spxSession.updatedAt });
    } catch (e) {
      sendJson(res, 400, { ok: false, error: e.message });
    }
    return;
  }

  // Proxy para https://spx.shopee.com.br/*
  if (urlPath.startsWith('/spx-proxy/')) {
    if (!spxSession.cookie) {
      sendJson(res, 401, { retcode: -1, message: 'Sessão SPX não conectada. Clique em "Conectar Sessão" no topo.' });
      return;
    }
    const targetPath = req.url.replace(/^\/spx-proxy/, '');
    const targetUrl = `https://spx.shopee.com.br${targetPath}`;
    try {
      const reqBody = (req.method !== 'GET' && req.method !== 'HEAD') ? await readBody(req) : undefined;
      const headers = {
        'accept': req.headers['accept'] || 'application/json,text/plain,*/*',
        'app': 'FMS Portal',
        'cookie': spxSession.cookie,
        'x-csrftoken': spxSession.csrf || req.headers['x-csrftoken'] || '',
        'origin': 'https://spx.shopee.com.br',
        'referer': 'https://spx.shopee.com.br/'
      };
      if (req.headers['content-type']) {
        headers['content-type'] = req.headers['content-type'];
      }
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: reqBody && reqBody.length ? reqBody : undefined
      });
      const buf = Buffer.from(await upstream.arrayBuffer());
      const ct = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
      res.writeHead(upstream.status, {
        'Content-Type': ct,
        'Cache-Control': 'no-store'
      });
      res.end(buf);
    } catch (e) {
      sendJson(res, 502, { retcode: -1, message: `Erro proxy SPX: ${e.message}` });
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`SPX Gestor Cloud Run rodando na porta ${PORT}`);
});
