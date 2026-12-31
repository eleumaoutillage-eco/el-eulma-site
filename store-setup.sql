-- ============================================================================
--  19 BRICO — المشروع الأول: قاعدة بيانات المتجر العامة فقط (بدون تخزين صور)
--  Main Store Database Setup SQL (Run in Supabase Project #1 -> SQL Editor)
-- ============================================================================
--  * الصور تُخزّن في المشروع الثاني باستخدام ملف: media-storage-setup.sql
--  * هذا الملف آمن لإعادة التشغيل (Idempotent).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1) الجداول الأساسية (Tables)
-- ----------------------------------------------------------------------------

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  owner_id uuid references auth.users(id) on delete set null,
  plan_id text default 'lifetime',
  plan_name text default 'خاص',
  cycle text default 'lifetime',
  status text not null default 'active',
  trial_ends_at timestamptz,
  subscription_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('owner', 'admin', 'merchant', 'staff', 'customer')),
  store_id uuid references public.stores(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sliders (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.config (
  store_id uuid not null references public.stores(id) on delete cascade,
  key text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (store_id, key)
);

create table if not exists public.orders (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tracking (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_comments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id text not null,
  author_name text not null,
  rating integer not null default 5 check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete set null,
  store_name text,
  store_slug text,
  author_name text not null,
  author_phone text,
  rating integer not null default 5 check (rating between 1 and 5),
  message text not null,
  source text default 'landing',
  featured boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_config (
  key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade,
  plan_id text,
  plan_name text,
  cycle text,
  payment_method text default 'manual',
  payment_ref text,
  receipt_url text,
  note text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 2) فهارس تسريع الأداء (Performance Indexes)
-- ----------------------------------------------------------------------------

create index if not exists idx_stores_slug on public.stores (slug);
create index if not exists idx_profiles_store_role on public.profiles (store_id, role);
create index if not exists idx_profiles_email_lower on public.profiles (lower(email));
create index if not exists idx_products_store_id on public.products (store_id);
create index if not exists idx_products_updated_at on public.products (store_id, updated_at desc);
create index if not exists idx_categories_store_id on public.categories (store_id);
create index if not exists idx_sliders_store_id on public.sliders (store_id);
create index if not exists idx_config_store_key on public.config (store_id, key);
create index if not exists idx_orders_store_id on public.orders (store_id);
create index if not exists idx_orders_updated_at on public.orders (store_id, updated_at desc);
create index if not exists idx_activities_store_id on public.activities (store_id, created_at desc);
create index if not exists idx_tracking_store_id on public.tracking (store_id);
create index if not exists idx_product_comments_lookup on public.product_comments (store_id, product_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 3) دوال الصلاحيات وإنشاء الملف الشخصي التلقائي
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1)),
    lower(coalesce(new.email, '')),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, name, email, role)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(coalesce(u.email, ''), '@', 1)),
  lower(coalesce(u.email, '')),
  'customer'
from auth.users u
on conflict (id) do nothing;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_store_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select store_id from public.profiles where id = auth.uid();
$$;

create or replace function public.can_manage_store(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role in ('owner', 'admin')
        or (p.role in ('merchant', 'staff') and p.store_id = p_store_id)
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 4) دوال العمليات الأساسية للمتجر (RPC Functions)
-- ----------------------------------------------------------------------------

create or replace function public.norm_dz_phone(p_phone text)
returns text
language sql
immutable
as $$
  select case
    when length(d) >= 11 and left(d, 3) = '213' then '0' || substring(d from 4)
    else d
  end
  from (
    select regexp_replace(
      translate(coalesce(p_phone, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '\D', '', 'g'
    ) as d
  ) s;
$$;

create or replace function public.is_phone_blocked(p_store_id uuid, p_phone text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_norm text := public.norm_dz_phone(p_phone);
  v_hit boolean := false;
begin
  if p_store_id is null or v_norm = '' then
    return false;
  end if;

  select exists (
    select 1
    from public.config c,
         jsonb_array_elements_text(coalesce(c.data->'blacklist', '[]'::jsonb)) as b(val)
    where c.store_id = p_store_id
      and c.key = 'security'
      and public.norm_dz_phone(b.val) = v_norm
  ) into v_hit;

  return coalesce(v_hit, false);
end;
$$;

create or replace function public.track_store_visit(p_store_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count bigint;
begin
  if p_store_id is null or not exists (select 1 from public.stores where id = p_store_id) then
    return 0;
  end if;

  insert into public.config (store_id, key, data, updated_at)
  values (
    p_store_id,
    'visitors',
    jsonb_build_object('count', 1, 'updatedAt', now()::text),
    now()
  )
  on conflict (store_id, key) do update set
    data = jsonb_build_object(
      'count', coalesce((public.config.data->>'count')::bigint, 0) + 1,
      'updatedAt', now()::text
    ),
    updated_at = now()
  returning (data->>'count')::bigint into v_count;

  return coalesce(v_count, 0);
end;
$$;

create or replace function public.create_order(p_store_id uuid, p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
  v_payload jsonb;
begin
  if p_store_id is null or p_order is null then
    raise exception 'invalid_order_payload';
  end if;

  if not exists (select 1 from public.stores where id = p_store_id) then
    raise exception 'store_not_found';
  end if;

  if public.is_phone_blocked(p_store_id, p_order->>'phone')
     or (coalesce(p_order->>'phone2', '') <> '' and public.is_phone_blocked(p_store_id, p_order->>'phone2')) then
    raise exception 'phone_blocked';
  end if;

  v_id := nullif(trim(coalesce(p_order->>'id', '')), '');
  if v_id is null then
    v_id := lpad((floor(random() * 9000) + 1000)::text, 4, '0');
  end if;

  v_payload := p_order || jsonb_build_object(
    'id', v_id,
    'status', coalesce(nullif(p_order->>'status', ''), 'pending'),
    'createdAt', coalesce(nullif(p_order->>'createdAt', ''), now()::text)
  );

  insert into public.orders (id, store_id, data, created_at, updated_at)
  values (v_id, p_store_id, v_payload, now(), now())
  on conflict (id) do update set
    data = excluded.data,
    updated_at = now();

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.track_order_by_phone(p_store_id uuid, p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(o.data order by o.created_at desc), '[]'::jsonb)
  from public.orders o
  where o.store_id = p_store_id
    and regexp_replace(coalesce(o.data->>'phone', ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
    and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 8;
$$;

create or replace function public.check_return_block(
  p_store_id uuid,
  p_phone text default '',
  p_name text default '',
  p_wilaya text default ''
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := lower(trim(coalesce(p_name, '')));
  v_wilaya text := lower(trim(coalesce(p_wilaya, '')));
  v_hit boolean := false;
begin
  if p_store_id is null then
    return false;
  end if;

  select exists (
    select 1
    from public.orders o
    where o.store_id = p_store_id
      and (o.data->>'status') = 'cancelled'
      and (
        (case when v_phone <> '' and regexp_replace(coalesce(o.data->>'phone', ''), '\D', '', 'g') = v_phone then 1 else 0 end) +
        (case when v_name <> '' and lower(trim(coalesce(o.data->>'customerName', ''))) = v_name then 1 else 0 end) +
        (case when v_wilaya <> '' and lower(trim(coalesce(o.data->>'wilaya', ''))) = v_wilaya then 1 else 0 end)
      ) >= 2
  ) into v_hit;

  return coalesce(v_hit, false);
end;
$$;

create or replace function public.resolve_login_email(p_identifier text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(p.email)
  from public.profiles p
  where p.email <> ''
    and (
      lower(p.email) = lower(trim(coalesce(p_identifier, '')))
      or regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')
         = regexp_replace(coalesce(p_identifier, ''), '\D', '', 'g')
    )
  limit 1;
$$;

create or replace function public.set_store_member(
  p_user uuid,
  p_store uuid,
  p_role text default 'staff',
  p_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_store(p_store) then
    raise exception 'forbidden';
  end if;

  if p_role not in ('merchant', 'staff') then
    raise exception 'invalid_role';
  end if;

  update public.profiles
  set store_id = p_store,
      role = p_role,
      name = coalesce(nullif(trim(p_name), ''), name),
      updated_at = now()
  where id = p_user;
end;
$$;

create or replace function public.add_store_member_by_email(
  p_store uuid,
  p_email text,
  p_role text default 'staff',
  p_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  if not public.can_manage_store(p_store) then
    raise exception 'forbidden';
  end if;

  select id into v_uid
  from public.profiles
  where lower(email) = lower(trim(coalesce(p_email, '')))
  limit 1;

  if v_uid is null then
    raise exception 'user_not_found';
  end if;

  perform public.set_store_member(v_uid, p_store, p_role, p_name);
end;
$$;

create or replace function public.remove_store_member(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store uuid;
begin
  select store_id into v_store from public.profiles where id = p_user;
  if v_store is null or not public.can_manage_store(v_store) then
    raise exception 'forbidden';
  end if;

  update public.profiles
  set store_id = null,
      role = 'customer',
      updated_at = now()
  where id = p_user
    and role = 'staff';
end;
$$;

create or replace function public.submit_customer_feedback(
  p_author_name text,
  p_author_phone text default null,
  p_rating integer default 5,
  p_message text default '',
  p_store_id uuid default null,
  p_store_name text default null,
  p_store_slug text default null,
  p_source text default 'landing'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.customer_feedback (
    store_id, store_name, store_slug, author_name, author_phone, rating, message, source
  )
  values (
    p_store_id, p_store_name, p_store_slug, trim(p_author_name), p_author_phone,
    greatest(1, least(5, coalesce(p_rating, 5))), trim(p_message), coalesce(p_source, 'landing')
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- منح الصلاحيات للدوال
grant execute on function public.norm_dz_phone(text) to anon, authenticated;
grant execute on function public.is_phone_blocked(uuid, text) to anon, authenticated;
grant execute on function public.track_store_visit(uuid) to anon, authenticated;
grant execute on function public.create_order(uuid, jsonb) to anon, authenticated;
grant execute on function public.track_order_by_phone(uuid, text) to anon, authenticated;
grant execute on function public.check_return_block(uuid, text, text, text) to anon, authenticated;
grant execute on function public.resolve_login_email(text) to anon, authenticated;
grant execute on function public.submit_customer_feedback(text, text, integer, text, uuid, text, text, text) to anon, authenticated;
grant execute on function public.set_store_member(uuid, uuid, text, text) to authenticated;
grant execute on function public.add_store_member_by_email(uuid, text, text, text) to authenticated;
grant execute on function public.remove_store_member(uuid) to authenticated;

-- منح الصلاحيات الأساسية للجداول (ضروري لتجنب خطأ 42501 permission denied)
grant usage on schema public to anon, authenticated;
grant select on public.stores, public.products, public.categories,
  public.sliders, public.config, public.product_comments,
  public.customer_feedback, public.platform_config to anon, authenticated;
grant insert on public.product_comments, public.customer_feedback to anon, authenticated;
grant select on public.profiles, public.orders, public.activities,
  public.tracking, public.subscription_requests to authenticated;
grant insert, update, delete on public.stores, public.profiles, public.products,
  public.categories, public.sliders, public.config, public.orders,
  public.activities, public.tracking, public.product_comments,
  public.customer_feedback, public.platform_config, public.subscription_requests to authenticated;

-- ----------------------------------------------------------------------------
-- 5) سياسات الأمان (Row Level Security - RLS)
-- ----------------------------------------------------------------------------

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.sliders enable row level security;
alter table public.config enable row level security;
alter table public.orders enable row level security;
alter table public.activities enable row level security;
alter table public.tracking enable row level security;
alter table public.product_comments enable row level security;
alter table public.customer_feedback enable row level security;
alter table public.platform_config enable row level security;
alter table public.subscription_requests enable row level security;

-- stores
drop policy if exists "stores_public_read" on public.stores;
create policy "stores_public_read" on public.stores for select using (true);
drop policy if exists "stores_manager_update" on public.stores;
create policy "stores_manager_update" on public.stores for update using (public.can_manage_store(id)) with check (public.can_manage_store(id));

-- profiles
drop policy if exists "profiles_read_own_or_team" on public.profiles;
create policy "profiles_read_own_or_team" on public.profiles for select using (
  id = auth.uid()
  or public.current_user_role() in ('owner', 'admin')
  or (store_id is not null and public.can_manage_store(store_id))
);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and store_id is not distinct from public.current_user_store_id()
  );

-- products
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products for select using (true);
drop policy if exists "products_manager_all" on public.products;
create policy "products_manager_all" on public.products for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- categories
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories for select using (true);
drop policy if exists "categories_manager_all" on public.categories;
create policy "categories_manager_all" on public.categories for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- sliders
drop policy if exists "sliders_public_read" on public.sliders;
create policy "sliders_public_read" on public.sliders for select using (true);
drop policy if exists "sliders_manager_all" on public.sliders;
create policy "sliders_manager_all" on public.sliders for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- config (القراءة العامة للمتجر، والكتابة للمدير فقط)
drop policy if exists "config_public_read" on public.config;
create policy "config_public_read" on public.config for select using (
  key in ('general', 'shipping', 'checkout', 'marketing')
  or public.can_manage_store(store_id)
);
drop policy if exists "config_manager_all" on public.config;
create policy "config_manager_all" on public.config for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- orders (الإدارة فقط؛ إنشاء وتتبع الطلبات يتم عبر create_order و track_order_by_phone)
drop policy if exists "orders_manager_all" on public.orders;
create policy "orders_manager_all" on public.orders for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- activities
drop policy if exists "activities_manager_all" on public.activities;
create policy "activities_manager_all" on public.activities for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- tracking
drop policy if exists "tracking_manager_all" on public.tracking;
create policy "tracking_manager_all" on public.tracking for all using (public.can_manage_store(store_id)) with check (public.can_manage_store(store_id));

-- product_comments
drop policy if exists "product_comments_public_read" on public.product_comments;
create policy "product_comments_public_read" on public.product_comments for select using (true);
drop policy if exists "product_comments_public_insert" on public.product_comments;
create policy "product_comments_public_insert" on public.product_comments for insert with check (true);
drop policy if exists "product_comments_manager_delete" on public.product_comments;
create policy "product_comments_manager_delete" on public.product_comments for delete using (public.can_manage_store(store_id));

-- customer_feedback
drop policy if exists "feedback_public_insert" on public.customer_feedback;
create policy "feedback_public_insert" on public.customer_feedback for insert with check (true);
drop policy if exists "feedback_public_read" on public.customer_feedback;
create policy "feedback_public_read" on public.customer_feedback for select using (true);
drop policy if exists "feedback_admin_manage" on public.customer_feedback;
create policy "feedback_admin_manage" on public.customer_feedback for all using (public.current_user_role() in ('owner', 'admin'));

-- platform_config
drop policy if exists "platform_config_public_read" on public.platform_config;
create policy "platform_config_public_read" on public.platform_config for select using (true);
drop policy if exists "platform_config_admin_write" on public.platform_config;
create policy "platform_config_admin_write" on public.platform_config for all using (public.current_user_role() in ('owner', 'admin'));

-- subscription_requests
drop policy if exists "sub_req_manager_read" on public.subscription_requests;
create policy "sub_req_manager_read" on public.subscription_requests for select using (store_id is not null and public.can_manage_store(store_id));

-- ----------------------------------------------------------------------------
-- 6) تجهيز المتجر الرئيسي الوحيد (main) مفعّلاً مدى الحياة
-- ----------------------------------------------------------------------------

insert into public.stores (slug, name, plan_id, plan_name, cycle, status)
values ('main', '19 BRICO', 'lifetime', 'خاص', 'lifetime', 'active')
on conflict (slug) do nothing;

-- ============================================================================
--  تم تجهيز قاعدة بيانات المتجر بنجاح.
--  لتعيين حسابك كمدير للمتجر بعد إنشائه في Authentication -> Users،
--  نفّذ أمر تحديث role إلى merchant في استعلام جديد منفصل.
-- ============================================================================
