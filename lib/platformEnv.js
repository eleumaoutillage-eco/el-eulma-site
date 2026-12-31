import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_CONFIG_PATH = path.resolve(__dirname, '..', 'store-config.js');

let cachedFileConfig = null;

const readFallbackStoreConfig = () => {
  if (cachedFileConfig) return cachedFileConfig;
  try {
    const raw = fs.readFileSync(STORE_CONFIG_PATH, 'utf8');
    const urlMatch = raw.match(/supabaseUrl\s*:\s*['"]([^'"]+)['"]/);
    const keyMatch = raw.match(/supabaseAnonKey\s*:\s*['"]([^'"]+)['"]/);
    cachedFileConfig = {
      platformUrl: (urlMatch?.[1] || '').trim(),
      platformAnon: (keyMatch?.[1] || '').trim()
    };
  } catch {
    cachedFileConfig = { platformUrl: '', platformAnon: '' };
  }
  return cachedFileConfig;
};

export const getPlatformEnv = () => {
  const envUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const envAnon = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (envUrl && envAnon) {
    return { platformUrl: envUrl, platformAnon: envAnon };
  }
  const fallback = readFallbackStoreConfig();
  return {
    platformUrl: envUrl || fallback.platformUrl,
    platformAnon: envAnon || fallback.platformAnon
  };
};

export const platformRequest = async (token, pathname, options = {}) => {
  const { platformUrl, platformAnon } = getPlatformEnv();
  if (!platformUrl || !platformAnon) {
    throw Object.assign(
      new Error('إعدادات Supabase ناقصة على الخادم'),
      { statusCode: 500 }
    );
  }
  const response = await fetch(`${platformUrl}${pathname}`, {
    ...options,
    headers: {
      apikey: platformAnon,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const rawMsg = (data && (data.message || data.error_description || data.msg)) || `HTTP ${response.status}`;
    const errCode = (data && (data.error_code || data.code)) || '';
    const isSessionMissing =
      errCode === 'session_not_found' ||
      errCode === 'bad_jwt' ||
      /session_id|session.*not exist|session.*expired|invalid jwt/i.test(String(rawMsg));
    if (isSessionMissing) {
      throw Object.assign(
        new Error('انتهت صلاحية الجلسة أو تم إغلاقها، يرجى إعادة تسجيل الدخول'),
        { statusCode: 401, code: 'SESSION_EXPIRED' }
      );
    }
    throw Object.assign(new Error(rawMsg), { statusCode: response.status, code: errCode || undefined });
  }
  return data;
};

export const requireManager = async (token) => {
  if (!token) throw Object.assign(new Error('يلزم تسجيل الدخول'), { statusCode: 401 });
  const user = await platformRequest(token, '/auth/v1/user');
  if (!user?.id) throw Object.assign(new Error('جلسة غير صالحة'), { statusCode: 401 });
  const rows = await platformRequest(token, `/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,store_id`);
  const profile = Array.isArray(rows) ? rows[0] : null;
  if (!profile || !['owner', 'admin', 'merchant', 'staff'].includes(profile.role)) {
    throw Object.assign(new Error('هذه العملية لمدير المتجر أو فريق المنصة فقط'), { statusCode: 403 });
  }
  return { user, profile };
};

export const assertCanManageStore = (profile, storeId) => {
  if (['owner', 'admin'].includes(profile.role)) return;
  if (!storeId || profile.store_id !== storeId) {
    throw Object.assign(new Error('ليس لديك صلاحية على هذا المتجر'), { statusCode: 403 });
  }
};
