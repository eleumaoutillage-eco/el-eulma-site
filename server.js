import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile();
} catch {}

const { default: deliveryHandler } = await import('./api/delivery.js');
const { default: aiHandler } = await import('./api/ai.js');
const { default: catalogHandler } = await import('./api/catalog.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const MIME_MAP = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};
const assetCache = new Map();
const assetsDir = path.join(__dirname, 'assets');

function loadCompressedAsset(absPath) {
  const stat = fs.statSync(absPath);
  const cached = assetCache.get(absPath);
  if (cached && cached.mtimeMs === stat.mtimeMs) return cached;
  const raw = fs.readFileSync(absPath);
  const ext = path.extname(absPath).toLowerCase();
  const entry = {
    mtimeMs: stat.mtimeMs,
    contentType: MIME_MAP[ext] || 'application/octet-stream',
    etag: `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
    raw,
    br: raw.length > 1024 ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : null,
    gzip: raw.length > 1024 ? zlib.gzipSync(raw, { level: 6 }) : null,
  };
  assetCache.set(absPath, entry);
  return entry;
}

function sendCompressed(req, res, buf, contentType, cacheControl) {
  res.setHeader('Content-Type', contentType);
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Accept-Encoding');
  const ae = String(req.headers['accept-encoding'] || '');
  if (buf.length > 1024 && ae.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    return res.end(zlib.gzipSync(buf, { level: 5 }));
  }
  return res.end(buf);
}

// Server-side API routes (Delivery companies & AI proxy)
app.all('/api/delivery', async (req, res) => {
  try {
    await deliveryHandler(req, res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  }
});

app.all('/api/ai', async (req, res) => {
  try {
    await aiHandler(req, res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  }
});

app.all('/api/catalog', async (req, res) => {
  try {
    await catalogHandler(req, res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  }
});

// Compressed, cached static /assets handler
app.get('/assets/{*splat}', (req, res, next) => {
  try {
    const rawSplat = req.params.splat;
    const rel = (Array.isArray(rawSplat) ? rawSplat.join('/') : String(rawSplat || '')).replace(/^\/+/, '');
    if (!rel) return next();
    const absPath = path.resolve(assetsDir, rel);
    if (!absPath.startsWith(assetsDir + path.sep) || !fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
      return next();
    }
    const ext = path.extname(absPath).toLowerCase();
    if (!MIME_MAP[ext]) return next();
    const entry = loadCompressedAsset(absPath);
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('ETag', entry.etag);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (req.headers['if-none-match'] === entry.etag) {
      return res.status(304).end();
    }
    const ae = String(req.headers['accept-encoding'] || '');
    if (entry.br && ae.includes('br')) {
      res.setHeader('Content-Encoding', 'br');
      return res.end(entry.br);
    }
    if (entry.gzip && ae.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      return res.end(entry.gzip);
    }
    return res.end(entry.raw);
  } catch {
    return next();
  }
});

app.use('/assets', express.static(assetsDir, {
  maxAge: '365d',
  immutable: true,
  etag: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));
app.use('/fonts', express.static(path.join(__dirname, 'fonts'), {
  maxAge: '365d',
  immutable: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
  },
}));
app.use('/images', express.static(path.join(__dirname, 'images'), {
  maxAge: '365d',
  immutable: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));
// Redirect legacy /src/assets/images/*.jpg URLs to optimized /images/*.webp
app.get('/src/assets/images/:file', (req, res, next) => {
  const file = String(req.params.file || '');
  const webpName = file.replace(/\.(?:jpe?g|png)$/i, '.webp');
  if (webpName && fs.existsSync(path.join(__dirname, 'images', webpName))) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.redirect(301, `/images/${encodeURIComponent(webpName)}`);
  }
  return next();
});
app.use('/src/assets/images', express.static(path.join(__dirname, 'src', 'assets', 'images'), {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
  },
}));
app.use('/icon', express.static(path.join(__dirname, 'icon'), {
  maxAge: '365d',
  immutable: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));

app.get('/store-config.js', (req, res) => {
  const buf = fs.readFileSync(path.join(__dirname, 'store-config.js'));
  sendCompressed(req, res, buf, 'application/javascript; charset=utf-8', 'no-store');
});

function getRequestOrigin(req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '19brico.vercel.app').split(',')[0].trim();
  return `${proto}://${host}`;
}

app.get('/robots.txt', (req, res) => {
  const origin = getRequestOrigin(req);
  const raw = fs.readFileSync(path.join(__dirname, 'robots.txt'), 'utf8')
    .replace(/https:\/\/(?:19brico|ecomdz-pro)\.vercel\.app/g, origin);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(raw);
});

app.get('/llms.txt', (req, res) => {
  const origin = getRequestOrigin(req);
  const raw = fs.readFileSync(path.join(__dirname, 'llms.txt'), 'utf8')
    .replace(/https:\/\/(?:19brico|ecomdz-pro)\.vercel\.app/g, origin);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(raw);
});

app.get('/.well-known/ard.json', (req, res) => {
  const ardPath = path.join(__dirname, '.well-known', 'ard.json');
  if (!fs.existsSync(ardPath)) {
    return res.status(404).json({ error: 'Not found' });
  }
  try {
    const origin = getRequestOrigin(req);
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '19brico.vercel.app').split(',')[0].trim().split(':')[0];
    const raw = JSON.parse(fs.readFileSync(ardPath, 'utf8'));
    raw.host = { ...raw.host, identifier: host };
    if (Array.isArray(raw.entries)) {
      raw.entries = raw.entries.map((entry) => ({
        ...entry,
        url: typeof entry.url === 'string' ? entry.url.replace(/https:\/\/(?:19brico|ecomdz-pro)\.vercel\.app/g, origin) : entry.url,
      }));
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.json(raw);
  } catch {
    return res.status(500).json({ error: 'Invalid ARD manifest' });
  }
});

app.get('/sitemap.xml', (req, res) => {
  const origin = getRequestOrigin(req);
  const raw = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8')
    .replace(/https:\/\/(?:19brico|ecomdz-pro)\.vercel\.app/g, origin);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(raw);
});

app.get('/manifest.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get('/brico-i18n.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'brico-i18n.js'));
});

// Cached SPA fallback for client-side routes (raw + gzip + brotli)
let cachedHtml = null;
const indexPath = path.join(__dirname, 'index.html');
function getCachedIndexHtml() {
  const stat = fs.statSync(indexPath);
  if (cachedHtml && cachedHtml.mtimeMs === stat.mtimeMs) return cachedHtml;
  const raw = fs.readFileSync(indexPath);
  cachedHtml = {
    mtimeMs: stat.mtimeMs,
    etag: `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
    raw,
    br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
    gzip: zlib.gzipSync(raw, { level: 9 }),
  };
  return cachedHtml;
}

const STATIC_PREFIX_RE = /^\/(?:api|assets|fonts|images|icon|\.well-known)(?:\/|$)/i;
const STATIC_EXT_RE = /\.(?:js|mjs|css|map|json|woff2?|ttf|eot|png|jpe?g|webp|avif|gif|svg|ico|xml|txt)$/i;

app.use((req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || STATIC_PREFIX_RE.test(req.path) || STATIC_EXT_RE.test(req.path)) {
    return res.status(404).end();
  }
  const entry = getCachedIndexHtml();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('ETag', entry.etag);
  if (req.method === 'HEAD') return res.end();
  const ae = String(req.headers['accept-encoding'] || '');
  if (ae.includes('br')) {
    res.setHeader('Content-Encoding', 'br');
    return res.end(entry.br);
  }
  if (ae.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    return res.end(entry.gzip);
  }
  return res.end(entry.raw);
});

app.listen(PORT, HOST, () => {
  console.log(`Private store server listening on http://${HOST}:${PORT}`);
});
