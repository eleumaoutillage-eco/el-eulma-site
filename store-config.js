// ============================================================================
//  إعدادات المتجر الخاص المستقل — عدّل هذا الملف فقط عند التسليم للزبون
//  Standalone Private Store Config — Dual Supabase (Store Data + Media Images)
// ============================================================================
//
//  1) المشروع الأول (بيانات المتجر العامة: منتجات، فئات، طلبات، إعدادات، دخول):
//     - ضع رابط ومفتاح المشروع في supabaseUrl و supabaseAnonKey.
//
//  2) المشروع الثاني (اختياري — مخصص لصور المتجر المضغوطة فقط لتخفيف الضغط):
//     - نفّذ القسم الأول من ملف media-storage-setup.sql داخل SQL Editor في مشروع الصور.
//     - ضع رابط ومفتاح مشروع الصور في mediaSupabaseUrl و mediaSupabaseAnonKey.
//     - إذا تركتها فارغة، سيُستخدم المشروع الأول تلقائياً للصور أيضاً.
//
//  تنبيه: لا تضع service_role key أو أي مفتاح سري هنا أبداً!
// ============================================================================

window.__STORE_CONFIG__ = {
  // المشروع الأول: قاعدة بيانات المتجر (النصوص، الطلبات، المستخدمون، الإعدادات)
  supabaseUrl: 'https://oozqoldhjpgbtegrxdih.supabase.co',
  supabaseAnonKey: 'sb_publishable_jGxph7zlBSIzaHR6Hj7h9g_okYTw9Vw',

  // المشروع الثاني (منفصل ومضغوط): تخزين صور المتجر فقط
  mediaSupabaseUrl: 'https://agffquepfskpxtwgcigw.supabase.co',
  mediaSupabaseAnonKey: 'sb_publishable_yWldCXAYbxtkiiZsTlKflw_tug3a6Sd',
  mediaBucket: 'media product
',
  storeSlug: 'main',
  storeName: '19 BRICO',
  platformMode: false,
  singleStoreMode: true
};