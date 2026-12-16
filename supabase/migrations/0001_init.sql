-- Bloomy Creations: initial schema
-- Run in Supabase dashboard -> SQL Editor (or `supabase db push`).

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  email text primary key
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  parent_id uuid references public.categories (id) on delete set null,
  image text,
  description text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sku text,
  description text,
  price numeric(10, 2) not null default 0 check (price >= 0),
  sale_price numeric(10, 2) check (sale_price is null or sale_price >= 0),
  effective_price numeric(10, 2) generated always as (coalesce(sale_price, price)) stored,
  stock_status text not null default 'in_stock'
    check (stock_status in ('in_stock', 'made_to_order', 'out_of_stock')),
  stock_qty int,
  category_id uuid references public.categories (id) on delete set null,
  tags text[] not null default '{}',
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_bestseller boolean not null default false,
  is_visible boolean not null default true,
  free_delivery boolean not null default false,
  delivery_note text,
  ships_in_text text,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_visible_created_idx on public.products (is_visible, created_at desc);
create index if not exists products_tags_idx on public.products using gin (tags);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);
create index if not exists product_images_product_idx on public.product_images (product_id, sort_order);

create table if not exists public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);
create index if not exists product_options_product_idx on public.product_options (product_id);

create table if not exists public.option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.product_options (id) on delete cascade,
  value text not null,
  extra_price numeric(10, 2) not null default 0,
  sort_order int not null default 0
);
create index if not exists option_values_option_idx on public.option_values (option_id);

create table if not exists public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null,
  type text not null default 'text' check (type in ('text', 'textarea', 'date')),
  required boolean not null default false,
  sort_order int not null default 0
);
create index if not exists custom_fields_product_idx on public.custom_fields (product_id);

-- ---------------------------------------------------------------------------
-- Marketing & content
-- ---------------------------------------------------------------------------
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text,
  subtitle text,
  image_desktop text,
  image_mobile text,
  link text,
  button_text text,
  placement text not null default 'hero' check (placement in ('hero', 'announcement', 'popup')),
  start_date timestamptz,
  end_date timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content text not null default '',
  is_visible boolean not null default true,
  show_in_footer boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key,
  value jsonb
);

create table if not exists public.order_clicks (
  id bigint generated always as identity primary key,
  product_id uuid references public.products (id) on delete cascade,
  channel text not null default 'instagram' check (channel in ('instagram', 'whatsapp')),
  created_at timestamptz not null default now()
);
create index if not exists order_clicks_created_idx on public.order_clicks (created_at desc);

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists pages_touch on public.pages;
create trigger pages_touch before update on public.pages
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Analytics helper
-- ---------------------------------------------------------------------------
create or replace function public.top_clicked_products(days int default 30, max_rows int default 10)
returns table (product_id uuid, name text, slug text, clicks bigint)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.name, p.slug, count(c.id) as clicks
  from public.order_clicks c
  join public.products p on p.id = c.product_id
  where public.is_admin()
    and c.created_at >= now() - make_interval(days => days)
  group by p.id, p.name, p.slug
  order by clicks desc
  limit max_rows;
$$;

grant execute on function public.top_clicked_products(int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_options enable row level security;
alter table public.option_values enable row level security;
alter table public.custom_fields enable row level security;
alter table public.banners enable row level security;
alter table public.pages enable row level security;
alter table public.settings enable row level security;
alter table public.order_clicks enable row level security;

-- admins: only admins can see the list; edit it from the SQL editor
drop policy if exists "admins read" on public.admins;
create policy "admins read" on public.admins for select using (public.is_admin());

-- categories
drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories
  for select using (is_visible or public.is_admin());
drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- products
drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products
  for select using (is_visible or public.is_admin());
drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- product children: readable when the parent product is readable
drop policy if exists "product_images public read" on public.product_images;
create policy "product_images public read" on public.product_images
  for select using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.is_visible or public.is_admin())
  ));
drop policy if exists "product_images admin write" on public.product_images;
create policy "product_images admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "product_options public read" on public.product_options;
create policy "product_options public read" on public.product_options
  for select using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.is_visible or public.is_admin())
  ));
drop policy if exists "product_options admin write" on public.product_options;
create policy "product_options admin write" on public.product_options
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "option_values public read" on public.option_values;
create policy "option_values public read" on public.option_values
  for select using (exists (
    select 1 from public.product_options o
    join public.products p on p.id = o.product_id
    where o.id = option_id and (p.is_visible or public.is_admin())
  ));
drop policy if exists "option_values admin write" on public.option_values;
create policy "option_values admin write" on public.option_values
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "custom_fields public read" on public.custom_fields;
create policy "custom_fields public read" on public.custom_fields
  for select using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.is_visible or public.is_admin())
  ));
drop policy if exists "custom_fields admin write" on public.custom_fields;
create policy "custom_fields admin write" on public.custom_fields
  for all using (public.is_admin()) with check (public.is_admin());

-- banners (date window is applied in the app)
drop policy if exists "banners public read" on public.banners;
create policy "banners public read" on public.banners
  for select using (is_active or public.is_admin());
drop policy if exists "banners admin write" on public.banners;
create policy "banners admin write" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- pages
drop policy if exists "pages public read" on public.pages;
create policy "pages public read" on public.pages
  for select using (is_visible or public.is_admin());
drop policy if exists "pages admin write" on public.pages;
create policy "pages admin write" on public.pages
  for all using (public.is_admin()) with check (public.is_admin());

-- settings
drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select using (true);
drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- order clicks: anyone can log a click, only admins can read
drop policy if exists "order_clicks public insert" on public.order_clicks;
create policy "order_clicks public insert" on public.order_clicks
  for insert with check (true);
drop policy if exists "order_clicks admin read" on public.order_clicks;
create policy "order_clicks admin read" on public.order_clicks
  for select using (public.is_admin());
drop policy if exists "order_clicks admin delete" on public.order_clicks;
create policy "order_clicks admin delete" on public.order_clicks
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Storage: public "media" bucket, admin-only uploads
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------------
insert into public.settings (key, value) values
  ('store_name', '"Bloomy Creations"'),
  ('tagline', '"Handmade gifts & creations, made with love"')
on conflict (key) do nothing;

insert into public.pages (slug, title, content, sort_order) values
  ('about', 'About Us',
   'Welcome to Bloomy Creations!

We create handmade gifts and creations with love and care. Every piece is made to order so you get something special.

Follow us on Instagram to see our latest work.', 1),
  ('faq', 'FAQ',
   'How do I place an order?
Open any product, choose your options and tap "Order on Instagram". Your order details are copied, just paste them in our Instagram chat.

How much is delivery?
Delivery charges depend on your location and delivery speed. We will confirm the exact amount in the chat.

Do you deliver all over India?
Yes, we deliver across India.

How do I pay?
We will share payment details in the Instagram chat after confirming your order.', 2),
  ('contact', 'Contact Us',
   'Have a question or a custom request? Message us on Instagram and we will get back to you soon.', 3)
on conflict (slug) do nothing;

-- After creating your admin user in Supabase Auth, run:
-- insert into public.admins (email) values ('you@example.com');
