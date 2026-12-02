-- Save to Sheet: Supabase destination.
-- The extension uses the public anon key, so this key may only INSERT.
-- Reading the data happens in the Supabase dashboard or with the service role.

create table if not exists public.saved_products (
  id           bigint generated always as identity primary key,
  name         text,
  price        numeric(12, 2),
  currency     text check (currency is null or char_length(currency) <= 3),
  sku          text,
  brand        text,
  image        text,
  availability text,
  url          text,
  domain       text,
  saved_at     timestamptz not null default now()
);

create index if not exists saved_products_domain_saved_at_idx
  on public.saved_products (domain, saved_at desc);

alter table public.saved_products enable row level security;

-- insert-only for anon; no select/update/delete policy = denied
drop policy if exists "anon can insert products" on public.saved_products;
create policy "anon can insert products"
  on public.saved_products
  for insert
  to anon
  with check (url is null or char_length(url) < 2048);

grant insert on public.saved_products to anon;
grant usage on sequence public.saved_products_id_seq to anon;
