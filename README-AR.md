# نسخة المتجر الخاص المستقل (متجر + لوحة تحكم فقط)

هذه النسخة في مجلد **`standalone-store/`** معزولة بالكامل عن المنصة الرئيسية، وجاهزة للبيع والتسليم لكل زبون على **استضافة خاصة** و**قاعدة بيانات Supabase خاصة به**.

## ما الذي تتضمنه هذه النسخة؟
- **واجهة متجر كاملة** على الرابط الرئيسي مباشرةً (`/`، `/product/:id`، `/landing/:id`، `/category`، `/cart`، `/checkout`، `/track`).
- **لوحة تحكم مدير المتجر** فقط (`/admin` — تسجيل الدخول من `/login`).
- **بدون** لوحة مالك منصة، **بدون** باقات أو اشتراكات، **بدون** نظام إحالة، **بدون** وضع ديمو، و**بدون** قيود الباقة المجانية (منتجات وصور وميزات غير محدودة).
- **خادم Node.js / Vercel جاهز** لربط شركات التوصيل (Yalidine / ZR Express / Ecotrack) وميزات الذكاء الاصطناعي بأمان.
- **قاعدة بيانات وتخزين ملفات معزولة تماماً** لكل زبون.

---

## خطوات التثبيت والتسليم لزبون جديد (5 دقائق)

### 1. إنشاء قاعدة بيانات Supabase خاصة بالزبون
1. أنشئ مشروعاً جديداً في [Supabase](https://supabase.com).
2. افتح **SQL Editor → New Query**.
3. انسخ كامل محتوى الملف **`store-setup.sql`** الموجود داخل هذا المجلد، الصقه واضغط **Run**.
   - سينشئ جميع الجداول، سياسات الأمان (RLS)، سلة تخزين الصور (`media`)، ودوال إنشاء وتتبع الطلبات، ويجهّز المتجر الوحيد باسم `main` مفعّلاً مدى الحياة.

### 2. إنشاء حساب مدير المتجر
1. في Supabase افتح **Authentication → Users → Add User → Create new user**.
2. أدخل البريد الإلكتروني وكلمة المرور الخاصة بالزبون، وفعّل **Auto Confirm User**.
3. ارجع إلى **SQL Editor** ونفّذ هذا الأمر مع استبدال البريد الإلكتروني:

```sql
update public.profiles
set role = 'merchant',
    store_id = (select id from public.stores where slug = 'main' limit 1)
where lower(email) = lower('admin@yourstore.com');
```

### 3. ربط الموقع بقاعدة البيانات
1. من Supabase افتح **Project Settings → API**.
2. انسخ:
   - **Project URL**
   - **anon / publishable key** *(لا تضع `service_role` أبداً!)*
3. افتح الملف **`store-config.js`** وضع القيم فيه:

```js
window.__STORE_CONFIG__ = {
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseAnonKey: 'YOUR_ANON_OR_PUBLISHABLE_KEY',
  storeSlug: 'main',
  storeName: 'اسم متجر الزبون',
  platformMode: false,
  singleStoreMode: true
};
```

### 4. الرفع على استضافة خاصة

#### الخيار أ: Vercel (الأسهل)
1. ارفع محتويات مجلد **`standalone-store/`** فقط كمستودع Git أو عبر Vercel CLI.
2. *(اختياري لتفعيل الذكاء الاصطناعي وربط التوصيل)* أضف متغيرات البيئة في **Settings → Environment Variables**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` *(اختياري)*
3. اضغط **Deploy**.

#### الخيار ب: استضافة VPS / Railway / Render / Node.js
1. ارفع محتويات مجلد **`standalone-store/`** إلى الخادم.
2. انسخ `.env.example` إلى `.env` واملأ القيم (اختياري للذكاء الاصطناعي وربط التوصيل).
3. نفّذ:
```bash
npm install
npm start
```
سيعمل المتجر على المنفذ المحدد في `PORT` (الافتراضي `3000`).

---

## الدخول وإعداد المتجر لأول مرة
- **رابط المتجر للزبائن:** `https://your-domain.com/`
- **رابط تسجيل الدخول ولوحة التحكم:** `https://your-domain.com/login` ← ثم `/admin`
- من داخل **الإعدادات** في لوحة التحكم يمكنك تعديل اسم المتجر، الشعار، الألوان، رقم الهاتف، روابط التواصل، أسعار التوصيل، وربط شركات التوصيل وبكسلات الإعلانات.

> **تنبيه أمني:** لا تسلّم أبداً ملف `store-config.js` وفيه بيانات مشروعك الرئيسي؛ هذه النسخة منظّفة تماماً ولا تحتوي على أي رابط أو مفتاح خاص بالمنصة.
