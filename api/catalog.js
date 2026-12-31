// Fast edge-cached public catalog endpoint for 19 BRICO.
// Drops the initial products payload from ~3.37 MB (full HTML descriptions + galleries)
// to ~30 KB brotli (lite catalog) or ~0.8 KB brotli (top 12 boot paint), while still
// serving full single-product details via ?id=<productId>.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORE_SELECT = 'id,slug,name,owner_id,plan_id,plan_name,cycle,status,trial_ends_at,subscription_ends_at,created_at';
const FIRST_IMG_RE = /,?\s*%(?:20|09)(?=https?:)|[|;\r\n]|,\s*(?=https?:)/i;
const LOCAL_ASSET_RE = /^\/src\/assets\/images\/([^.?]+)\.(?:jpe?g|png)$/i;
const CACHE_TTL_MS = 60_000;

let cachedEnv = null;
const memCache = new Map();
const fullProdCache = new Map();

function readStoreConfig() {
  if (cachedEnv) return cachedEnv;
  let cfg = {};
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', 'store-config.js'), 'utf8');
    const urlM = raw.match(/supabaseUrl\s*:\s*['"]([^'"]+)['"]/);
    const keyM = raw.match(/supabaseAnonKey\s*:\s*['"]([^'"]+)['"]/);
    const slugM = raw.match(/storeSlug\s*:\s*['"]([^'"]+)['"]/);
    cfg = {
      supabaseUrl: urlM ? urlM[1] : '',
      supabaseAnonKey: keyM ? keyM[1] : '',
      storeSlug: slugM ? slugM[1] : 'main',
    };
  } catch {}
  cachedEnv = {
    supabaseUrl: String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || cfg.supabaseUrl || 'https://oozqoldhjpgbtegrxdih.supabase.co').replace(/\/+$/, ''),
    supabaseAnonKey: String(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || cfg.supabaseAnonKey || 'sb_publishable_jGxph7zlBSIzaHR6Hj7h9g_okYTw9Vw'),
    storeSlug: String(process.env.STORE_SLUG || cfg.storeSlug || 'main'),
  };
  return cachedEnv;
}

function optLocal(src) {
  if (!src || typeof src !== 'string') return '';
  return src.trim().replace(LOCAL_ASSET_RE, '/images/$1.webp');
}

function firstImage(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const part = raw.split(FIRST_IMG_RE)[0] || '';
  return optLocal(part);
}

function toLiteProductRow(row) {
  const d = row && row.data && typeof row.data === 'object' ? row.data : {};
  const out = {
    id: d.id || row.id,
    name: d.name || '',
    price: d.price,
    category: d.category,
    image: firstImage(d.image || (Array.isArray(d.images) && d.images[0]) || ''),
    status: d.status || 'normal',
    createdAt: d.createdAt || '',
    _lite: true,
  };
  if (d.sku) out.sku = d.sku;
  if (d.oldPrice) out.oldPrice = d.oldPrice;
  if (d.stock !== undefined) out.stock = d.stock;
  if (d.cost !== undefined) out.cost = d.cost;
  if (d.discountExpiry) out.discountExpiry = d.discountExpiry;
  if (d.featured) out.featured = d.featured;
  if (d.freeShipping) out.freeShipping = d.freeShipping;
  if (d.enableColors === false) out.enableColors = false;
  if (d.enableSizes === false) out.enableSizes = false;
  if (Array.isArray(d.colors) && d.colors.length) out.colors = d.colors;
  if (Array.isArray(d.sizes) && d.sizes.length) out.sizes = d.sizes;
  if (d.landingPage && typeof d.landingPage === 'object' && d.landingPage.enabled !== false) {
    out.landingPage = { enabled: true };
  }
  return { id: row.id, data: out };
}

async function sbGet(base, key, queryPath) {
  const res = await fetch(`${base}/rest/v1${queryPath}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}`);
  }
  return res.json();
}

async function fetchAllProducts(base, key, sid) {
  const all = [];
  for (let off = 0; off < 20000; off += 1000) {
    const res = await fetch(`${base}/rest/v1/products?select=id,data&store_id=eq.${encodeURIComponent(sid)}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        Range: `${off}-${off + 999}`,
      },
    });
    if (!res.ok) throw new Error(`Supabase products ${res.status}`);
    const page = await res.json();
    if (!Array.isArray(page) || page.length === 0) break;
    all.push(...page);
    if (page.length < 1000) break;
  }
  return all;
}

function sendJsonCompressed(req, res, payload, cacheControl) {
  const key = req.url || '';
  let entry = payload.__packed;
  if (!entry) {
    const raw = Buffer.from(JSON.stringify(payload), 'utf8');
    entry = {
      raw,
      br: raw.length > 1024 ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : null,
      gzip: raw.length > 1024 ? zlib.gzipSync(raw, { level: 6 }) : null,
    };
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Accept-Encoding');
  const ae = String(req.headers['accept-encoding'] || '');
  if (entry.br && ae.includes('br')) {
    res.setHeader('Content-Encoding', 'br');
    res.statusCode = 200;
    return res.end(entry.br);
  }
  if (entry.gzip && ae.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.statusCode = 200;
    return res.end(entry.gzip);
  }
  res.statusCode = 200;
  return res.end(entry.raw);
}

function packPayload(obj) {
  const raw = Buffer.from(JSON.stringify(obj), 'utf8');
  return {
    raw,
    br: raw.length > 1024 ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : null,
    gzip: raw.length > 1024 ? zlib.gzipSync(raw, { level: 6 }) : null,
  };
}

export function purgeCatalogCache() {
  memCache.clear();
  fullProdCache.clear();
}

export default async function handler(req, res) {
  const q = req.query || (() => {
    try {
      const u = new URL(req.url || '/', 'http://localhost');
      const o = {};
      u.searchParams.forEach((v, k) => { o[k] = v; });
      return o;
    } catch {
      return {};
    }
  })();

  const mode = String(q.mode || 'boot');
  const fresh = q.fresh === '1' || q.fresh === 'true';

  if (mode === 'purge' || req.method === 'POST') {
    purgeCatalogCache();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 200;
    return res.end('{"ok":true}');
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end('{"error":"Method not allowed"}');
  }

  const { supabaseUrl, supabaseAnonKey, storeSlug } = readStoreConfig();
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('unconfigured')) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end('{"error":"Store backend not configured"}');
  }

  const slug = String(q.slug || storeSlug || 'main');
  const reqStoreId = String(q.storeId || '');
  const prodId = String(q.id || '');
  const now = Date.now();
  const cacheHeader = fresh
    ? 'no-store'
    : 'public, max-age=30, s-maxage=120, stale-while-revalidate=600';

  try {
    // 1) Single full product details (with full HTML description + images gallery)
    if (prodId) {
      const fKey = `${reqStoreId}:${prodId}`;
      const hit = !fresh && fullProdCache.get(fKey);
      if (hit && now - hit.ts < CACHE_TTL_MS * 3) {
        return sendJsonCompressed(req, res, { __packed: hit.packed }, cacheHeader);
      }
      const filter = reqStoreId
        ? `&store_id=eq.${encodeURIComponent(reqStoreId)}`
        : '';
      const rows = await sbGet(supabaseUrl, supabaseAnonKey, `/products?select=id,data&id=eq.${encodeURIComponent(prodId)}${filter}&limit=1`);
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        return res.end('{"error":"Product not found"}');
      }
      const packed = packPayload({ id: row.id, data: row.data || {} });
      fullProdCache.set(fKey, { ts: now, packed });
      if (fullProdCache.size > 400) {
        const firstKey = fullProdCache.keys().next().value;
        fullProdCache.delete(firstKey);
      }
      return sendJsonCompressed(req, res, { __packed: packed }, cacheHeader);
    }

    // 2) Full lite catalog / boot bundle
    const cKey = `${mode}:${slug}:${reqStoreId}`;
    const hit = !fresh && memCache.get(cKey);
    if (hit && now - hit.ts < CACHE_TTL_MS) {
      return sendJsonCompressed(req, res, { __packed: hit.packed }, cacheHeader);
    }

    if (mode === 'products') {
      if (!reqStoreId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.end('{"error":"storeId required"}');
      }
      const rawProducts = await fetchAllProducts(supabaseUrl, supabaseAnonKey, reqStoreId);
      const liteProducts = rawProducts
        .map(toLiteProductRow)
        .sort((a, b) => (Date.parse(b.data.createdAt || '') || 0) - (Date.parse(a.data.createdAt || '') || 0));
      const packed = packPayload({ storeId: reqStoreId, products: liteProducts, lite: true });
      memCache.set(cKey, { ts: now, packed });
      return sendJsonCompressed(req, res, { __packed: packed }, cacheHeader);
    }

    // mode === 'boot': single round-trip returning store + sliders + categories + config + ALL lite products
    let store = null;
    let sid = reqStoreId;
    if (sid) {
      const [stRows, slRows, caRows, cfRows, rawProducts] = await Promise.all([
        sbGet(supabaseUrl, supabaseAnonKey, `/stores?select=${STORE_SELECT}&id=eq.${encodeURIComponent(sid)}&limit=1`),
        sbGet(supabaseUrl, supabaseAnonKey, `/sliders?select=id,data&store_id=eq.${encodeURIComponent(sid)}`),
        sbGet(supabaseUrl, supabaseAnonKey, `/categories?select=id,data&store_id=eq.${encodeURIComponent(sid)}`),
        sbGet(supabaseUrl, supabaseAnonKey, `/config?select=key,data&store_id=eq.${encodeURIComponent(sid)}`),
        fetchAllProducts(supabaseUrl, supabaseAnonKey, sid),
      ]);
      store = Array.isArray(stRows) ? stRows[0] || null : null;
      const liteProducts = (Array.isArray(rawProducts) ? rawProducts : [])
        .map(toLiteProductRow)
        .sort((a, b) => (Date.parse(b.data.createdAt || '') || 0) - (Date.parse(a.data.createdAt || '') || 0));
      const packed = packPayload({
        store,
        storeId: sid,
        sliders: Array.isArray(slRows) ? slRows : [],
        categories: Array.isArray(caRows) ? caRows : [],
        config: Array.isArray(cfRows) ? cfRows : [],
        products: liteProducts,
        lite: true,
      });
      memCache.set(cKey, { ts: now, packed });
      return sendJsonCompressed(req, res, { __packed: packed }, cacheHeader);
    }

    const stRows = await sbGet(supabaseUrl, supabaseAnonKey, `/stores?select=${STORE_SELECT}&slug=eq.${encodeURIComponent(slug)}&limit=1`);
    store = Array.isArray(stRows) ? stRows[0] || null : null;
    sid = store && store.id ? String(store.id) : '';
    if (!sid) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end('{"error":"Store not found"}');
    }
    const [slRows, caRows, cfRows, rawProducts] = await Promise.all([
      sbGet(supabaseUrl, supabaseAnonKey, `/sliders?select=id,data&store_id=eq.${encodeURIComponent(sid)}`),
      sbGet(supabaseUrl, supabaseAnonKey, `/categories?select=id,data&store_id=eq.${encodeURIComponent(sid)}`),
      sbGet(supabaseUrl, supabaseAnonKey, `/config?select=key,data&store_id=eq.${encodeURIComponent(sid)}`),
      fetchAllProducts(supabaseUrl, supabaseAnonKey, sid),
    ]);
    const liteProducts = (Array.isArray(rawProducts) ? rawProducts : [])
      .map(toLiteProductRow)
      .sort((a, b) => (Date.parse(b.data.createdAt || '') || 0) - (Date.parse(a.data.createdAt || '') || 0));
    const packed = packPayload({
      store,
      storeId: sid,
      sliders: Array.isArray(slRows) ? slRows : [],
      categories: Array.isArray(caRows) ? caRows : [],
      config: Array.isArray(cfRows) ? cfRows : [],
      products: liteProducts,
      lite: true,
    });
    memCache.set(cKey, { ts: now, packed });
    return sendJsonCompressed(req, res, { __packed: packed }, cacheHeader);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream error' }));
  }
}
