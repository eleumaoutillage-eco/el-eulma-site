// Server-side proxy for delivery companies (Yalidine, ZR Express, HHD / Ecotrack).
// Uses unified Supabase config with store-config.js fallback and allows owner/admin/merchant/staff.

import { createParcel, fetchDeliveryFees, testConnection, trackParcel } from '../lib/deliveryProviders.js';
import { assertCanManageStore, getPlatformEnv, platformRequest, requireManager } from '../lib/platformEnv.js';

const loadOrderRow = async (token, orderId) => {
  const rows = await platformRequest(
    token,
    `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,store_id,data`
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.store_id) throw Object.assign(new Error('لم يتم العثور على الطلب'), { statusCode: 404 });
  return row;
};

const loadDeliverySettings = async (token, storeId) => {
  const rows = await platformRequest(
    token,
    `/rest/v1/config?store_id=eq.${encodeURIComponent(storeId)}&key=eq.delivery&select=data`
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.data) throw Object.assign(new Error('لم يتم إعداد شركة التوصيل بعد (الإعدادات ← شركات التوصيل)'), { statusCode: 400 });
  return row.data;
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { platformUrl, platformAnon } = getPlatformEnv();
  if (!platformUrl || !platformAnon) {
    res.status(500).json({ error: 'إعدادات Supabase ناقصة على الخادم' });
    return;
  }

  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const { profile } = await requireManager(token);

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action;

    if (action === 'test') {
      if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) {
        res.status(400).json({ error: 'إعدادات التوصيل مطلوبة' });
        return;
      }
      assertCanManageStore(profile, body.storeId || profile.store_id);
      const result = await testConnection(body.settings);
      res.status(200).json(result);
      return;
    }

    if (action === 'create') {
      if (!body.order?.id) {
        res.status(400).json({ error: 'بيانات الطلب مطلوبة' });
        return;
      }
      const orderRow = await loadOrderRow(token, String(body.order.id));
      assertCanManageStore(profile, orderRow.store_id);
      const settings = await loadDeliverySettings(token, orderRow.store_id);
      const shipment = await createParcel(settings, body.order);
      res.status(200).json(shipment);
      return;
    }

    if (action === 'createBulk') {
      const orders = Array.isArray(body.orders) ? body.orders.slice(0, 25) : [];
      if (orders.length === 0) {
        res.status(400).json({ error: 'اختر طلباً واحداً على الأقل' });
        return;
      }
      const settingsCache = new Map();
      const results = [];
      for (const order of orders) {
        if (!order?.id) {
          results.push({ orderId: null, ok: false, error: 'رقم طلب غير صالح' });
          continue;
        }
        try {
          const orderRow = await loadOrderRow(token, String(order.id));
          assertCanManageStore(profile, orderRow.store_id);
          let settings = settingsCache.get(orderRow.store_id);
          if (!settings) {
            settings = await loadDeliverySettings(token, orderRow.store_id);
            settingsCache.set(orderRow.store_id, settings);
          }
          const shipment = await createParcel(settings, order);
          results.push({ orderId: String(order.id), ok: true, shipment });
        } catch (err) {
          results.push({
            orderId: String(order.id),
            ok: false,
            error: err instanceof Error ? err.message : 'تعذر الإرسال'
          });
        }
      }
      res.status(200).json({ results });
      return;
    }

    if (action === 'track') {
      if (!body.orderId) {
        res.status(400).json({ error: 'رقم الطلب مطلوب' });
        return;
      }
      const orderRow = await loadOrderRow(token, String(body.orderId));
      assertCanManageStore(profile, orderRow.store_id);
      const tracking = body.tracking || orderRow.data?.shipment?.tracking;
      if (!tracking) {
        res.status(400).json({ error: 'لا يوجد رقم تتبع لهذا الطلب بعد' });
        return;
      }
      const settings = await loadDeliverySettings(token, orderRow.store_id);
      const result = await trackParcel(settings, tracking);
      res.status(200).json(result);
      return;
    }

    if (action === 'trackBulk') {
      const orderIds = Array.isArray(body.orderIds) ? body.orderIds.slice(0, 30) : [];
      if (orderIds.length === 0) {
        res.status(400).json({ error: 'قائمة الطلبات مطلوبة' });
        return;
      }
      const settingsCache = new Map();
      const updates = [];
      for (const orderId of orderIds) {
        try {
          const orderRow = await loadOrderRow(token, String(orderId));
          assertCanManageStore(profile, orderRow.store_id);
          const tracking = orderRow.data?.shipment?.tracking;
          if (!tracking) continue;
          let settings = settingsCache.get(orderRow.store_id);
          if (!settings) {
            settings = await loadDeliverySettings(token, orderRow.store_id);
            settingsCache.set(orderRow.store_id, settings);
          }
          const info = await trackParcel(settings, tracking);
          updates.push({ orderId: String(orderId), ok: true, ...info });
        } catch (err) {
          updates.push({
            orderId: String(orderId),
            ok: false,
            error: err instanceof Error ? err.message : 'تعذر التتبع'
          });
        }
      }
      res.status(200).json({ updates });
      return;
    }

    if (action === 'fees') {
      const storeId = body.storeId || profile.store_id;
      assertCanManageStore(profile, storeId);
      const settings = await loadDeliverySettings(token, storeId);
      const fees = await fetchDeliveryFees(settings);
      res.status(200).json({ fees });
      return;
    }

    res.status(400).json({ error: 'إجراء غير معروف' });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      error: error instanceof Error ? error.message : 'خطأ غير متوقع',
      ...(error && error.code ? { code: error.code } : {})
    });
  }
}
