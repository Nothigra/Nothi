-- 028 — Nothi v2
--
-- Everything the v2 site and app need, in one file, safe to run once
-- (every statement is "if not exists" / "or replace"):
--   1. Admins
--   2. Withdrawal right (14 days in Europe, 7 days elsewhere), refund requests, download log
--   3. Price history → reference price (lowest price of the last 30 days, for crossed-out prices)
--   4. Product details: version + updates, requirements, file list, rights, file fingerprint, bundles, pay what you want
--   5. Seller identity + parental consent for 13–17 year olds; publishing gate
--   6. In-app notifications + notification preferences
--   7. Ideas & votes
--   8. Services (Fiverr-style) with money held until the buyer validates
--   9. "Made with this pack" videos
--  10. Promo codes, referrals
--  11. Funnel events, seller "since you were away", live sales
--  12. Two-factor check before changing where payouts go
--  13. Reports moderation
--  14. Monthly editing contests
--  15. Email queue (receipts, parental consent, Monday summary) + scheduled jobs
--
-- Nothing here deletes data. Run it in the Supabase SQL editor (see docs/APPLIQUER-NOTHI-V2.md).

-- ═════════════════════════════════════════════════════════════════════════
-- 1. Admins
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create or replace function public.is_admin(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = p_user);
$$;
grant execute on function public.is_admin(uuid) to anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 2. Withdrawal right, refunds, downloads
-- ═════════════════════════════════════════════════════════════════════════
-- 14 days where the law says so (EU + EEA + UK), 7 days everywhere else.
create or replace function public.withdrawal_days(p_country text)
returns integer language sql immutable as $$
  select case when upper(coalesce(p_country, '')) in (
    'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU',
    'MT','NL','PL','PT','RO','SK','SI','ES','SE',          -- EU
    'IS','LI','NO',                                          -- EEA
    'GB'                                                     -- UK (same 14 days)
  ) then 14 else 7 end;
$$;

alter table public.purchases add column if not exists withdrawal_waived   boolean not null default true;
alter table public.purchases add column if not exists waived_at           timestamptz;
alter table public.purchases add column if not exists withdrawal_deadline timestamptz;
alter table public.purchases add column if not exists buyer_country       text;
alter table public.purchases add column if not exists first_download_at   timestamptz;
alter table public.purchases add column if not exists coupon_code         text;
alter table public.purchases add column if not exists discount_cents      integer not null default 0;
alter table public.purchases add column if not exists referrer_id         uuid references public.profiles(id) on delete set null;
alter table public.purchases add column if not exists referral_fee_cents  integer not null default 0;
alter table public.purchases add column if not exists bundle_purchase_id  uuid references public.purchases(id) on delete cascade;

alter table public.checkout_carts add column if not exists waive_withdrawal boolean not null default true;
alter table public.checkout_carts add column if not exists buyer_country   text;
alter table public.checkout_carts add column if not exists coupon_code     text;
alter table public.checkout_carts add column if not exists referrer_id     uuid;

-- The buyer can give up the waiting period later, to download right away.
-- A bundle refunded (or revived) → the packs inside follow.
create or replace function public.trg_bundle_children_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    update purchases set status = new.status, refunded_at = new.refunded_at where bundle_purchase_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists bundle_children_status on public.purchases;
create trigger bundle_children_status after update of status on public.purchases
  for each row execute function public.trg_bundle_children_status();

create or replace function public.waive_withdrawal(p_purchase_id uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_row purchases;
begin
  select * into v_row from purchases where id = p_purchase_id and buyer_id = auth.uid();
  if not found then raise exception 'not your purchase'; end if;
  if v_row.status <> 'completed' then raise exception 'purchase not active'; end if;
  update purchases set withdrawal_waived = true, waived_at = now()
   where id = p_purchase_id and withdrawal_waived = false;
  update purchases set withdrawal_waived = true, waived_at = now()
   where bundle_purchase_id = p_purchase_id and withdrawal_waived = false;
  return now();
end $$;
revoke all on function public.waive_withdrawal(uuid) from public, anon;
grant execute on function public.waive_withdrawal(uuid) to authenticated;

create table if not exists public.download_events (
  id          bigint generated always as identity primary key,
  purchase_id uuid references public.purchases(id) on delete cascade,
  user_id     uuid,
  product_id  uuid,
  created_at  timestamptz not null default now()
);
create index if not exists download_events_purchase_idx on public.download_events(purchase_id);
alter table public.download_events enable row level security;
revoke all on public.download_events from anon, authenticated;
drop policy if exists "Admins read downloads" on public.download_events;
create policy "Admins read downloads" on public.download_events for select to authenticated using (public.is_admin());
grant select on public.download_events to authenticated;

create table if not exists public.refund_requests (
  id          uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  buyer_id    uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (reason in ('withdrawal', 'broken', 'not_as_described', 'other')),
  details     text check (length(details) <= 2000),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'refunded')),
  admin_note  text,
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
create index if not exists refund_requests_purchase_idx on public.refund_requests(purchase_id);
alter table public.refund_requests enable row level security;
drop policy if exists "Buyers read own refund requests" on public.refund_requests;
create policy "Buyers read own refund requests" on public.refund_requests for select to authenticated
  using (buyer_id = auth.uid() or public.is_admin());
drop policy if exists "Buyers ask for a refund" on public.refund_requests;
create policy "Buyers ask for a refund" on public.refund_requests for insert to authenticated
  with check (
    buyer_id = auth.uid() and status = 'pending' and reason <> 'withdrawal'
    and exists (select 1 from purchases p where p.id = purchase_id and p.buyer_id = auth.uid()
                and p.status = 'completed' and coalesce(p.is_free, false) = false)
  );
drop policy if exists "Admins decide refunds" on public.refund_requests;
create policy "Admins decide refunds" on public.refund_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.refund_requests to authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 3. Price history → reference price
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.product_price_history (
  id           bigint generated always as identity primary key,
  product_id   uuid not null references public.products(id) on delete cascade,
  price        numeric not null,
  sale_price   numeric,
  sale_ends_at timestamptz,
  recorded_at  timestamptz not null default now()
);
create index if not exists price_history_product_idx on public.product_price_history(product_id, recorded_at desc);
alter table public.product_price_history enable row level security;
revoke all on public.product_price_history from anon, authenticated;

create or replace function public.trg_record_price()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT'
     or new.price is distinct from old.price
     or new.sale_price is distinct from old.sale_price
     or new.sale_ends_at is distinct from old.sale_ends_at then
    insert into product_price_history(product_id, price, sale_price, sale_ends_at)
    values (new.id, new.price, new.sale_price, new.sale_ends_at);
  end if;
  return new;
end $$;
drop trigger if exists record_price on public.products;
create trigger record_price after insert or update of price, sale_price, sale_ends_at on public.products
  for each row execute function public.trg_record_price();

-- Start the history with today's prices (once).
insert into public.product_price_history(product_id, price, sale_price, sale_ends_at, recorded_at)
select p.id, p.price, p.sale_price, p.sale_ends_at, coalesce(p.updated_at, p.created_at)
from public.products p
where not exists (select 1 from public.product_price_history h where h.product_id = p.id);

-- The lowest price of the last 30 days (sales that already ended count; the
-- current one doesn't). A crossed-out price is only shown when the price
-- today is lower than this.
create or replace function public.reference_price(p_product uuid)
returns numeric language sql stable security definer set search_path = public as $$
  with w as (
    select price, sale_price, sale_ends_at from product_price_history
     where product_id = p_product and recorded_at >= now() - interval '30 days'
    union all
    (select price, sale_price, sale_ends_at from product_price_history
      where product_id = p_product and recorded_at < now() - interval '30 days'
      order by recorded_at desc limit 1)
  )
  select min(case when sale_price is not null and sale_ends_at is not null and sale_ends_at <= now()
                  then least(price, sale_price) else price end)
  from w;
$$;
grant execute on function public.reference_price(uuid) to anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 4. Product details
-- ═════════════════════════════════════════════════════════════════════════
alter table public.products add column if not exists version             text not null default '1.0';
alter table public.products add column if not exists requirements        jsonb not null default '{}'::jsonb;
alter table public.products add column if not exists files_list          jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists file_hash           text;
alter table public.products add column if not exists rights_confirmed_at timestamptz;
alter table public.products add column if not exists needs_review        boolean not null default false;
alter table public.products add column if not exists bundle_product_ids  uuid[] not null default '{}';
alter table public.products add column if not exists pay_what_you_want   boolean not null default false;
alter table public.products add column if not exists compare_media       jsonb;
create index if not exists products_file_hash_idx on public.products(file_hash) where file_hash is not null;

create table if not exists public.product_versions (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  version     text not null check (length(version) between 1 and 20),
  notes       text check (length(notes) <= 2000),
  file_path   text,
  file_size   text,
  created_at  timestamptz not null default now(),
  unique (product_id, version)
);
alter table public.product_versions enable row level security;
drop policy if exists "Versions are public" on public.product_versions;
create policy "Versions are public" on public.product_versions for select using (true);
drop policy if exists "Sellers add versions" on public.product_versions;
create policy "Sellers add versions" on public.product_versions for insert to authenticated
  with check (exists (select 1 from products p where p.id = product_id and p.seller_id = auth.uid()));
grant select on public.product_versions to anon, authenticated;
grant insert on public.product_versions to authenticated;
-- file_path stays private: only the download function (service role) reads it
revoke select (file_path) on public.product_versions from anon, authenticated;

-- A new version becomes the product's version and file.
create or replace function public.trg_product_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update products set version = new.version,
         file_path = coalesce(new.file_path, file_path),
         file_size = coalesce(new.file_size, file_size),
         updated_at = now()
   where id = new.product_id;
  return new;
end $$;
drop trigger if exists product_version_apply on public.product_versions;
create trigger product_version_apply after insert on public.product_versions
  for each row execute function public.trg_product_version();

-- Same file already sold by someone else → hidden for review + automatic report.
alter table public.reports alter column reporter_id drop not null;
-- A report now points at exactly one thing: a product, a person, a service, an idea or a video.
alter table public.reports drop constraint if exists check_report_target;
alter table public.reports add column if not exists auto              boolean not null default false;
alter table public.reports add column if not exists resolved_at       timestamptz;
alter table public.reports add column if not exists resolved_by       uuid;
alter table public.reports add column if not exists resolution_note   text;
alter table public.reports add column if not exists reported_service_id uuid;
alter table public.reports add column if not exists reported_idea_id    uuid;
alter table public.reports add column if not exists reported_video_id   uuid;
alter table public.reports add constraint check_report_target check (
  num_nonnulls(reported_product_id, reported_service_id, reported_idea_id, reported_video_id) <= 1
  and num_nonnulls(reported_product_id, reported_user_id, reported_service_id, reported_idea_id, reported_video_id) >= 1
);

-- Sellers can't clear the review flag or fake their counters themselves.
create or replace function public.trg_product_protect()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not is_admin() then
    if tg_op = 'INSERT' then
      new.needs_review := false;
      new.sales_count := 0; new.revenue := 0; new.views := 0; new.reviews_count := 0; new.rating := 0;
      new.boosted_until := null; new.is_featured := false;
    else
      new.needs_review := old.needs_review;
      new.sales_count := old.sales_count; new.revenue := old.revenue; new.views := old.views;
      new.reviews_count := old.reviews_count; new.rating := old.rating;
      new.boosted_until := old.boosted_until; new.is_featured := old.is_featured;
    end if;
  end if;
  return new;
end $$;
-- the name starts with "a_" so it runs before the other "before" triggers
drop trigger if exists a_product_protect on public.products;
create trigger a_product_protect before insert or update on public.products
  for each row execute function public.trg_product_protect();

create or replace function public.trg_check_duplicate_file()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_other uuid;
begin
  if new.file_hash is null or (tg_op = 'UPDATE' and new.file_hash is not distinct from old.file_hash) then
    return new;
  end if;
  select id into v_other from products
   where file_hash = new.file_hash and seller_id <> new.seller_id and id <> new.id
   order by created_at limit 1;
  if v_other is not null then
    new.needs_review := true;
    begin
      insert into reports(reporter_id, reported_product_id, reason, details, auto)
      values (null, coalesce(case when tg_op = 'UPDATE' then new.id end, v_other), 'duplicate_file',
              'Same file as product ' || v_other || ' from another seller' || case when tg_op = 'INSERT' then ' (new product: ' || new.title || ')' else '' end, true);
    exception when others then null;  -- a report must never block publishing
    end;
  end if;
  return new;
end $$;
drop trigger if exists check_duplicate_file on public.products;
create trigger check_duplicate_file before insert or update of file_hash on public.products
  for each row execute function public.trg_check_duplicate_file();

-- ═════════════════════════════════════════════════════════════════════════
-- 5. Seller identity + parental consent
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.seller_profiles (
  user_id               uuid primary key references public.profiles(id) on delete cascade,
  legal_name            text not null check (length(legal_name) between 2 and 120),
  country               text not null check (length(country) = 2),
  birthdate             date not null,
  guardian_name         text,
  guardian_email        text,
  guardian_token        uuid default gen_random_uuid(),
  guardian_requested_at timestamptz,
  guardian_confirmed_at timestamptz,
  rights_accepted_at    timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
alter table public.seller_profiles enable row level security;
drop policy if exists "Sellers read own identity" on public.seller_profiles;
create policy "Sellers read own identity" on public.seller_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
grant select on public.seller_profiles to authenticated;
revoke select (guardian_token) on public.seller_profiles from authenticated;
-- Written only through open_shop() below (age rules checked there).

create or replace function public.age_years(p_birth date)
returns integer language sql stable as $$ select extract(year from age(current_date, p_birth))::int; $$;

create or replace function public.open_shop(p_legal_name text, p_country text, p_birthdate date,
                                            p_guardian_name text default null, p_guardian_email text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_age int; v_minor boolean; v_row seller_profiles;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  v_age := age_years(p_birthdate);
  if v_age < 13 then raise exception 'too_young'; end if;
  v_minor := v_age < 18;
  if v_minor and (coalesce(p_guardian_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(coalesce(p_guardian_name, '')) < 2) then
    raise exception 'guardian_required';
  end if;
  insert into seller_profiles(user_id, legal_name, country, birthdate, guardian_name, guardian_email,
                              guardian_requested_at, guardian_confirmed_at)
  values (auth.uid(), trim(p_legal_name), upper(p_country), p_birthdate,
          case when v_minor then trim(p_guardian_name) end,
          case when v_minor then lower(trim(p_guardian_email)) end,
          case when v_minor then now() end, null)
  on conflict (user_id) do update set
    legal_name = excluded.legal_name, country = excluded.country, birthdate = excluded.birthdate,
    guardian_name = excluded.guardian_name,
    -- a new guardian email needs a new confirmation
    guardian_confirmed_at = case when seller_profiles.guardian_email is not distinct from excluded.guardian_email
                                 then seller_profiles.guardian_confirmed_at end,
    guardian_token = case when seller_profiles.guardian_email is not distinct from excluded.guardian_email
                          then seller_profiles.guardian_token else gen_random_uuid() end,
    guardian_email = excluded.guardian_email,
    guardian_requested_at = excluded.guardian_requested_at,
    updated_at = now()
  returning * into v_row;
  if v_minor and v_row.guardian_confirmed_at is null then
    perform queue_email('guardian_consent', auth.uid(), v_row.user_id);
  end if;
  return jsonb_build_object('minor', v_minor, 'guardian_confirmed', v_row.guardian_confirmed_at is not null);
end $$;
revoke all on function public.open_shop(text, text, date, text, text) from public, anon;
grant execute on function public.open_shop(text, text, date, text, text) to authenticated;

-- The parent clicks the link in the email (no account needed).
create or replace function public.confirm_guardian_consent(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_name text;
begin
  update seller_profiles set guardian_confirmed_at = coalesce(guardian_confirmed_at, now()), updated_at = now()
   where guardian_token = p_token and guardian_email is not null
  returning user_id into v_user;
  if v_user is null then return null; end if;
  select username into v_name from profiles where id = v_user;
  perform notify_user(v_user, 'shop', 'shop_ready', jsonb_build_object());
  return coalesce(v_name, 'ok');
end $$;
grant execute on function public.confirm_guardian_consent(uuid) to anon, authenticated;

create or replace function public.seller_status(p_user uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select case
    when s.user_id is null then 'none'
    when age_years(s.birthdate) < 18 and s.guardian_confirmed_at is null then 'waiting_guardian'
    else 'ready' end
  from (select 1) x left join seller_profiles s on s.user_id = p_user;
$$;
grant execute on function public.seller_status(uuid) to authenticated;

-- New publications need an opened shop (products already online are not touched).
create or replace function public.trg_publish_gate()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published')
     and current_user in ('authenticated', 'anon') then
    if seller_status(new.seller_id) <> 'ready' then
      raise exception 'shop_not_ready';
    end if;
    if new.rights_confirmed_at is null then
      raise exception 'rights_not_confirmed';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists publish_gate on public.products;
create trigger publish_gate before insert or update of status on public.products
  for each row execute function public.trg_publish_gate();

-- ═════════════════════════════════════════════════════════════════════════
-- 6. Notifications + preferences
-- ═════════════════════════════════════════════════════════════════════════
alter table public.profiles add column if not exists notif_prefs jsonb not null default
  '{"sales": true, "messages": true, "follows": true, "price_drops": true, "updates": true,
    "ideas": true, "orders": true, "shop": true, "sounds": true, "live_sound": true,
    "email_receipts": true, "email_weekly": true}'::jsonb;
alter table public.profiles add column if not exists notif_prefs_set_at     timestamptz;
alter table public.profiles add column if not exists last_dashboard_seen_at timestamptz;
alter table public.profiles add column if not exists referred_by            uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists referred_at            timestamptz;
alter table public.profiles add column if not exists first_sale_seen        boolean not null default false;
alter table public.profiles add column if not exists locale                 text;   -- 'fr', 'en', 'es': language of phone notifications

-- Who referred someone is set once, by set_referrer(), never by hand.
create or replace function public.trg_profile_referral_protect()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then new.referred_by := null; new.referred_at := null;
    else new.referred_by := old.referred_by; new.referred_at := old.referred_at; end if;
  end if;
  return new;
end $$;
drop trigger if exists profile_referral_protect on public.profiles;
create trigger profile_referral_protect before insert or update on public.profiles
  for each row execute function public.trg_profile_referral_protect();

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  category   text not null,
  kind       text not null,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users mark own notifications" on public.notifications;
create policy "Users mark own notifications" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications" on public.notifications for delete to authenticated using (user_id = auth.uid());
grant select, update, delete on public.notifications to authenticated;

-- One place that decides: the person's preference for that category is respected.
-- The text is written by the site/app from (kind, data), in the reader's language.
create or replace function public.notify_user(p_user uuid, p_category text, p_kind text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_on boolean;
begin
  if p_user is null then return; end if;
  select coalesce((notif_prefs ->> p_category)::boolean, true) into v_on from profiles where id = p_user;
  if v_on is distinct from false then
    insert into notifications(user_id, category, kind, data) values (p_user, p_category, p_kind, coalesce(p_data, '{}'));
  end if;
end $$;
revoke all on function public.notify_user(uuid, text, text, jsonb) from public, anon, authenticated;

create or replace function public.save_notif_prefs(p_prefs jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- only known keys, only booleans
  select coalesce(jsonb_object_agg(k, (p_prefs ->> k)::boolean), '{}'::jsonb) into v
    from jsonb_object_keys(p_prefs) k
   where k in ('sales','messages','follows','price_drops','updates','ideas','orders','shop','sounds','live_sound','email_receipts','email_weekly')
     and jsonb_typeof(p_prefs -> k) = 'boolean';
  update profiles set notif_prefs = notif_prefs || v, notif_prefs_set_at = now() where id = auth.uid()
  returning notif_prefs into v;
  return v;
end $$;
revoke all on function public.save_notif_prefs(jsonb) from public, anon;
grant execute on function public.save_notif_prefs(jsonb) to authenticated;

-- In-app notifications also go to the phone (send-push re-checks the choices).
-- Sales and messages already have their own push (migration 022).
create or replace function public.trg_notification_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.category <> 'sales' then
    begin
      perform queue_push('notification', new.id);
    exception when others then raise warning 'notification push: %', sqlerrm;
    end;
  end if;
  return new;
end $$;
drop trigger if exists notification_push on public.notifications;
create trigger notification_push after insert on public.notifications
  for each row execute function public.trg_notification_push();

-- New pack published → followers. Sale starts → people who saved it. New version → buyers.
create or replace function public.trg_notify_product()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; v_name text;
begin
  select username into v_name from profiles where id = new.seller_id;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    for r in select follower_id from follows where creator_id = new.seller_id loop
      perform notify_user(r.follower_id, 'follows', 'new_product',
        jsonb_build_object('product_id', new.id, 'title', new.title, 'creator', v_name));
    end loop;
  end if;
  if tg_op = 'UPDATE' and new.status = 'published' and new.sale_price is not null
     and old.sale_price is null and coalesce(new.sale_ends_at, 'infinity') > now() then
    for r in select id from profiles
              where jsonb_path_exists(wishlist_collections, '$[*].items[*] ? (@.id == $id)',
                                      jsonb_build_object('id', new.id::text)) loop
      perform notify_user(r.id, 'price_drops', 'price_drop',
        jsonb_build_object('product_id', new.id, 'title', new.title, 'price', new.price, 'sale_price', new.sale_price));
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists notify_product on public.products;
create trigger notify_product after insert or update of status, sale_price on public.products
  for each row execute function public.trg_notify_product();

create or replace function public.trg_notify_version()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; v_title text;
begin
  select title into v_title from products where id = new.product_id;
  for r in select buyer_id from purchases where product_id = new.product_id and status = 'completed' loop
    perform notify_user(r.buyer_id, 'updates', 'new_version',
      jsonb_build_object('product_id', new.product_id, 'title', v_title, 'version', new.version));
  end loop;
  return new;
end $$;
drop trigger if exists notify_version on public.product_versions;
create trigger notify_version after insert on public.product_versions
  for each row execute function public.trg_notify_version();

-- Sale → seller (and their very first sale is flagged for the celebration)
create or replace function public.trg_notify_sale()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_title text; v_first boolean;
begin
  if new.status = 'completed' and new.bundle_purchase_id is null
     and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    select title into v_title from products where id = new.product_id;
    select not exists (select 1 from purchases where seller_id = new.seller_id and status = 'completed'
                        and coalesce(is_free, false) = false and id <> new.id) into v_first;
    perform notify_user(new.seller_id, 'sales', case when coalesce(new.is_free, false) then 'free_claim' else 'sale' end,
      jsonb_build_object('product_id', new.product_id, 'title', v_title, 'amount_cents',
                         coalesce(new.seller_amount_cents, 0), 'first', v_first and not coalesce(new.is_free, false),
                         'country', new.buyer_country));
  end if;
  return new;
end $$;
drop trigger if exists notify_sale on public.purchases;
create trigger notify_sale after insert or update of status on public.purchases
  for each row execute function public.trg_notify_sale();

-- ═════════════════════════════════════════════════════════════════════════
-- 7. Ideas & votes
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.ideas (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid references public.profiles(id) on delete set null,  -- null = posted by Nothi
  title         text not null check (length(trim(title)) between 4 and 80),
  body          text not null default '' check (length(body) <= 2000),
  category      text not null default 'other' check (category in ('buyer', 'seller', 'app', 'bug', 'other')),
  status        text not null default 'proposed'
                check (status in ('proposed', 'reviewing', 'planned', 'in_progress', 'done', 'declined', 'duplicate')),
  duplicate_of  uuid references public.ideas(id) on delete set null,
  official_note text check (length(official_note) <= 1000),
  vote_count    integer not null default 0,
  comment_count integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists ideas_votes_idx on public.ideas(vote_count desc, created_at desc);
create table if not exists public.idea_votes (
  idea_id    uuid not null references public.ideas(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create table if not exists public.idea_comments (
  id          uuid primary key default gen_random_uuid(),
  idea_id     uuid not null references public.ideas(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete set null,
  body        text not null check (length(trim(body)) between 1 and 1000),
  is_official boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists idea_comments_idea_idx on public.idea_comments(idea_id, created_at);

alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;
alter table public.idea_comments enable row level security;

drop policy if exists "Ideas are public" on public.ideas;
create policy "Ideas are public" on public.ideas for select using (true);
drop policy if exists "Members propose ideas" on public.ideas;
create policy "Members propose ideas" on public.ideas for insert to authenticated
  with check (author_id = auth.uid() and status = 'proposed' and vote_count = 0 and comment_count = 0
              and official_note is null and duplicate_of is null);
drop policy if exists "Admins manage ideas" on public.ideas;
create policy "Admins manage ideas" on public.ideas for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Authors delete unvoted ideas" on public.ideas;
create policy "Authors delete unvoted ideas" on public.ideas for delete to authenticated
  using ((author_id = auth.uid() and vote_count <= 1) or public.is_admin());

drop policy if exists "Votes are public" on public.idea_votes;
create policy "Votes are public" on public.idea_votes for select using (true);
drop policy if exists "Members vote" on public.idea_votes;
create policy "Members vote" on public.idea_votes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Members unvote" on public.idea_votes;
create policy "Members unvote" on public.idea_votes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "Comments are public" on public.idea_comments;
create policy "Comments are public" on public.idea_comments for select using (true);
drop policy if exists "Members comment" on public.idea_comments;
create policy "Members comment" on public.idea_comments for insert to authenticated
  with check (user_id = auth.uid() and (is_official = false or public.is_admin()));
drop policy if exists "Own comments can be removed" on public.idea_comments;
create policy "Own comments can be removed" on public.idea_comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

grant select on public.ideas, public.idea_votes, public.idea_comments to anon, authenticated;
grant insert, update, delete on public.ideas to authenticated;
grant insert, delete on public.idea_votes to authenticated;
grant insert, delete on public.idea_comments to authenticated;

-- 3 new ideas per day per person
create or replace function public.trg_idea_rate_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and
     (select count(*) from ideas where author_id = new.author_id and created_at > now() - interval '1 day') >= 3 then
    raise exception 'idea_limit';
  end if;
  new.title := trim(new.title);
  return new;
end $$;
drop trigger if exists idea_rate_limit on public.ideas;
create trigger idea_rate_limit before insert on public.ideas for each row execute function public.trg_idea_rate_limit();

create or replace function public.trg_idea_votes_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_count int; v_author uuid;
begin
  if tg_op = 'INSERT' then
    update ideas set vote_count = vote_count + 1 where id = new.idea_id returning vote_count, author_id into v_count, v_author;
    if v_count = 10 and v_author is not null then
      perform award_xp_once(v_author, 'idea_10_votes', new.idea_id, 10);
      perform notify_user(v_author, 'ideas', 'idea_10_votes', jsonb_build_object('idea_id', new.idea_id));
    end if;
  else
    update ideas set vote_count = greatest(vote_count - 1, 0) where id = old.idea_id;
  end if;
  return null;
end $$;
drop trigger if exists idea_votes_count on public.idea_votes;
create trigger idea_votes_count after insert or delete on public.idea_votes
  for each row execute function public.trg_idea_votes_count();

create or replace function public.trg_idea_comments_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update ideas set comment_count = comment_count + 1 where id = new.idea_id;
  else update ideas set comment_count = greatest(comment_count - 1, 0) where id = old.idea_id; end if;
  return null;
end $$;
drop trigger if exists idea_comments_count on public.idea_comments;
create trigger idea_comments_count after insert or delete on public.idea_comments
  for each row execute function public.trg_idea_comments_count();

-- Status change → voters and author are told; done → "Visionnaire" badge for the author.
create or replace function public.trg_idea_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    for r in select user_id from idea_votes where idea_id = new.id
             union select new.author_id where new.author_id is not null loop
      perform notify_user(r.user_id, 'ideas', 'idea_status',
        jsonb_build_object('idea_id', new.id, 'title', new.title, 'status', new.status));
    end loop;
    if new.status = 'done' and new.author_id is not null then
      update profiles set unlocked_badges = array_append(coalesce(unlocked_badges, '{}'), 'visionary')
       where id = new.author_id and not ('visionary' = any(coalesce(unlocked_badges, '{}')));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists idea_status on public.ideas;
create trigger idea_status before update on public.ideas for each row execute function public.trg_idea_status();

-- Duplicate: votes move to the original idea.
create or replace function public.merge_idea(p_from uuid, p_into uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  insert into idea_votes(idea_id, user_id, created_at)
    select p_into, user_id, created_at from idea_votes where idea_id = p_from
    on conflict do nothing;
  update ideas set status = 'duplicate', duplicate_of = p_into where id = p_from;
end $$;
grant execute on function public.merge_idea(uuid, uuid) to authenticated;

-- Trending: recent votes count more (Hacker News style).
create or replace view public.ideas_ranked
with (security_invoker = true) as
select i.*,
       pr.username   as author_username,
       pr.avatar_url as author_avatar,
       i.vote_count / power(extract(epoch from (now() - i.created_at)) / 3600 + 2, 1.5) as trending_score
from public.ideas i
left join public.profiles pr on pr.id = i.author_id;
grant select on public.ideas_ranked to anon, authenticated;

-- First ideas, so the page doesn't open empty (taken from the UX review).
insert into public.ideas (author_id, title, body, category, status)
select null, t.title, t.body, t.category, 'proposed'
from (values
  ('Écouter les packs de sons avant d''acheter', 'Une forme d''onde cliquable sur chaque pack SFX, et le son au survol des cartes.', 'buyer'),
  ('Envoyer un pack sur mon ordinateur depuis l''appli', 'Un bouton dans la bibliothèque de l''appli pour recevoir le lien sur l''ordinateur.', 'app'),
  ('Panneau Nothi dans After Effects et Premiere', 'Retrouver ses packs achetés dans le logiciel et les glisser dans la timeline.', 'buyer'),
  ('Codes promo pour les créateurs', 'Créer un code -20 % pour sa communauté TikTok.', 'seller'),
  ('Voir des montages faits avec un pack', 'Sur la page d''un pack, des vidéos TikTok ou YouTube faites avec.', 'buyer'),
  ('Avant / après pour les LUTs', 'Un curseur pour comparer l''image avec et sans la LUT.', 'buyer'),
  ('Résumé de mes ventes chaque lundi', 'Un petit résumé de la semaine, seulement quand il y a eu des ventes.', 'seller'),
  ('Concours de montage chaque mois', 'Un thème, des packs imposés, et la communauté vote.', 'other'),
  ('Rayon « utilisable sur téléphone »', 'Les packs CapCut, Alight Motion et VN regroupés.', 'app'),
  ('Proposer mes services de monteur', 'Vendre un montage sur mesure, avec paiement protégé.', 'seller')
) as t(title, body, category)
where not exists (select 1 from public.ideas);

-- ═════════════════════════════════════════════════════════════════════════
-- 8. Services (Fiverr-style), money held until the buyer validates
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.services (
  id           uuid primary key default gen_random_uuid(),
  seller_id    uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (length(trim(title)) between 6 and 90),
  description  text not null default '' check (length(description) <= 5000),
  category     text not null default 'editing'
               check (category in ('editing', 'motion', 'color', 'sound', 'thumbnail', 'captions', 'vfx', 'other')),
  software     text[] not null default '{}',
  media        jsonb not null default '[]'::jsonb,
  status       text not null default 'draft' check (status in ('draft', 'published', 'paused')),
  orders_count integer not null default 0,
  rating       numeric not null default 0,
  reviews_count integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists services_seller_idx on public.services(seller_id);
create table if not exists public.service_packages (
  id            uuid primary key default gen_random_uuid(),
  service_id    uuid not null references public.services(id) on delete cascade,
  tier          smallint not null check (tier between 1 and 3),
  name          text not null check (length(trim(name)) between 2 and 40),
  description   text not null default '' check (length(description) <= 600),
  price         numeric not null check (price >= 5 and price <= 5000),
  delivery_days smallint not null check (delivery_days between 1 and 60),
  revisions     smallint not null default 1 check (revisions between 0 and 10),
  unique (service_id, tier)
);
create table if not exists public.service_orders (
  id                       uuid primary key default gen_random_uuid(),
  service_id               uuid references public.services(id) on delete set null,
  package_id               uuid references public.service_packages(id) on delete set null,
  buyer_id                 uuid references public.profiles(id) on delete set null,
  seller_id                uuid references public.profiles(id) on delete set null,
  title                    text not null,
  package_name             text not null,
  price_cents              integer not null check (price_cents > 0),
  platform_fee_cents       integer,
  stripe_fee_cents         integer,
  seller_amount_cents      integer,
  status                   text not null default 'awaiting_payment' check (status in (
                             'awaiting_payment', 'paid', 'in_progress', 'delivered', 'revision_requested',
                             'completed', 'cancelled', 'disputed', 'refunded')),
  brief                    text not null default '' check (length(brief) <= 4000),
  revisions_allowed        smallint not null default 1,
  revisions_used           smallint not null default 0,
  delivery_days            smallint not null,
  due_at                   timestamptz,
  delivered_at             timestamptz,
  auto_complete_at         timestamptz,
  completed_at             timestamptz,
  cancelled_at             timestamptz,
  buyer_country            text,
  stripe_session_id        text,
  stripe_payment_intent_id text,
  stripe_transfer_id       text,
  paypal_payout_id         uuid,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (buyer_id is distinct from seller_id)
);
create index if not exists service_orders_buyer_idx on public.service_orders(buyer_id, created_at desc);
create index if not exists service_orders_seller_idx on public.service_orders(seller_id, created_at desc);
create table if not exists public.service_order_events (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.service_orders(id) on delete cascade,
  actor_id        uuid,
  kind            text not null check (kind in ('created', 'paid', 'started', 'message', 'delivery', 'revision',
                                                'accepted', 'auto_completed', 'cancelled', 'dispute', 'resolved')),
  body            text check (length(body) <= 4000),
  attachment_url  text,
  attachment_name text,
  created_at      timestamptz not null default now()
);
create index if not exists service_order_events_order_idx on public.service_order_events(order_id, created_at);

alter table public.services enable row level security;
alter table public.service_packages enable row level security;
alter table public.service_orders enable row level security;
alter table public.service_order_events enable row level security;

drop policy if exists "Published services are public" on public.services;
create policy "Published services are public" on public.services for select
  using (status = 'published' or seller_id = auth.uid() or public.is_admin());
drop policy if exists "Sellers manage own services" on public.services;
create policy "Sellers manage own services" on public.services for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid() and orders_count >= 0);
drop policy if exists "Packages follow their service" on public.service_packages;
create policy "Packages follow their service" on public.service_packages for select
  using (exists (select 1 from services s where s.id = service_id and (s.status = 'published' or s.seller_id = auth.uid())));
drop policy if exists "Sellers manage own packages" on public.service_packages;
create policy "Sellers manage own packages" on public.service_packages for all to authenticated
  using (exists (select 1 from services s where s.id = service_id and s.seller_id = auth.uid()))
  with check (exists (select 1 from services s where s.id = service_id and s.seller_id = auth.uid()));
drop policy if exists "Parties read their orders" on public.service_orders;
create policy "Parties read their orders" on public.service_orders for select to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());
drop policy if exists "Parties read order events" on public.service_order_events;
create policy "Parties read order events" on public.service_order_events for select to authenticated
  using (exists (select 1 from service_orders o where o.id = order_id
                 and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())));

grant select on public.services, public.service_packages to anon, authenticated;
grant insert, update, delete on public.services, public.service_packages to authenticated;
grant select on public.service_orders, public.service_order_events to authenticated;
-- Orders and events are written only by the functions below and the Stripe webhook.

-- Sellers can't change counters on their own services
create or replace function public.trg_service_protect()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.orders_count := coalesce(old.orders_count, 0);
    new.rating := coalesce(old.rating, 0);
    new.reviews_count := coalesce(old.reviews_count, 0);
    if new.status = 'published' and seller_status(new.seller_id) <> 'ready' then
      raise exception 'shop_not_ready';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists service_protect on public.services;
create trigger service_protect before insert or update on public.services
  for each row execute function public.trg_service_protect();

create or replace view public.public_services
with (security_invoker = true) as
select s.id, s.seller_id, s.title, s.description, s.category, s.software, s.media, s.orders_count,
       s.rating, s.reviews_count, s.created_at,
       pr.username as seller_username, pr.avatar_url as seller_avatar, coalesce(pr.level, 1) as seller_level,
       (pr.plan = 'pro' and pr.show_pro_badge) as seller_is_pro,
       (select min(price) from service_packages p where p.service_id = s.id) as from_price,
       (select min(delivery_days) from service_packages p where p.service_id = s.id) as fastest_days
from public.services s
join public.profiles pr on pr.id = s.seller_id
where s.status = 'published';
grant select on public.public_services to anon, authenticated;

-- Order steps (each checks who is acting and the current step)
create or replace function public.service_order_event(p_order uuid, p_actor uuid, p_kind text,
                                                      p_body text default null, p_url text default null, p_name text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o service_orders; v_other uuid;
begin
  select * into o from service_orders where id = p_order;
  insert into service_order_events(order_id, actor_id, kind, body, attachment_url, attachment_name)
  values (p_order, p_actor, p_kind, p_body, p_url, p_name);
  v_other := case when p_actor = o.buyer_id then o.seller_id else o.buyer_id end;
  if p_actor is null then
    perform notify_user(o.buyer_id, 'orders', 'order_' || p_kind, jsonb_build_object('order_id', o.id, 'title', o.title));
    perform notify_user(o.seller_id, 'orders', 'order_' || p_kind, jsonb_build_object('order_id', o.id, 'title', o.title));
  else
    perform notify_user(v_other, 'orders', 'order_' || p_kind, jsonb_build_object('order_id', o.id, 'title', o.title));
  end if;
end $$;
revoke all on function public.service_order_event(uuid, uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.service_order_action(p_order uuid, p_action text,
                                                       p_body text default null, p_url text default null, p_name text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o service_orders; me uuid := auth.uid();
begin
  select * into o from service_orders where id = p_order for update;
  if not found or me is null or (me <> o.buyer_id and me <> o.seller_id) then raise exception 'not your order'; end if;
  if p_body is not null and length(p_body) > 4000 then raise exception 'too long'; end if;

  if p_action = 'message' then
    if o.status in ('awaiting_payment', 'cancelled', 'refunded') then raise exception 'order closed'; end if;
    perform service_order_event(p_order, me, 'message', p_body, p_url, p_name);

  elsif p_action = 'start' then
    if me <> o.seller_id or o.status <> 'paid' then raise exception 'cannot start'; end if;
    update service_orders set status = 'in_progress', updated_at = now() where id = p_order;
    perform service_order_event(p_order, me, 'started', p_body);

  elsif p_action = 'deliver' then
    if me <> o.seller_id or o.status not in ('paid', 'in_progress', 'revision_requested') then raise exception 'cannot deliver'; end if;
    if p_url is null and coalesce(length(trim(p_body)), 0) = 0 then raise exception 'empty delivery'; end if;
    update service_orders set status = 'delivered', delivered_at = now(), auto_complete_at = now() + interval '3 days',
           updated_at = now() where id = p_order;
    perform service_order_event(p_order, me, 'delivery', p_body, p_url, p_name);

  elsif p_action = 'revision' then
    if me <> o.buyer_id or o.status <> 'delivered' then raise exception 'cannot ask'; end if;
    if o.revisions_used >= o.revisions_allowed then raise exception 'no_revisions_left'; end if;
    update service_orders set status = 'revision_requested', revisions_used = revisions_used + 1,
           auto_complete_at = null, updated_at = now() where id = p_order;
    perform service_order_event(p_order, me, 'revision', p_body);

  elsif p_action = 'accept' then
    if me <> o.buyer_id or o.status <> 'delivered' then raise exception 'cannot accept'; end if;
    update service_orders set status = 'completed', completed_at = now(), updated_at = now() where id = p_order;
    update services set orders_count = orders_count + 1 where id = o.service_id;
    perform service_order_event(p_order, me, 'accepted', p_body);

  elsif p_action = 'dispute' then
    if o.status not in ('paid', 'in_progress', 'delivered', 'revision_requested') then raise exception 'cannot dispute'; end if;
    if coalesce(length(trim(p_body)), 0) < 10 then raise exception 'explain_dispute'; end if;
    update service_orders set status = 'disputed', auto_complete_at = null, updated_at = now() where id = p_order;
    perform service_order_event(p_order, me, 'dispute', p_body);
    insert into reports(reporter_id, reported_user_id, reported_service_id, reason, details)
    values (me, case when me = o.buyer_id then o.seller_id else o.buyer_id end, o.service_id, 'order_dispute',
            'Order ' || o.id || ': ' || p_body);
  else
    raise exception 'unknown action';
  end if;
  return (select status from service_orders where id = p_order);
end $$;
revoke all on function public.service_order_action(uuid, text, text, text, text) from public, anon;
grant execute on function public.service_order_action(uuid, text, text, text, text) to authenticated;

-- Delivered and no answer for 3 days → validated automatically.
create or replace function public.service_orders_autocomplete()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id, service_id from service_orders where status = 'delivered' and auto_complete_at <= now() for update skip locked loop
    update service_orders set status = 'completed', completed_at = now(), updated_at = now() where id = r.id;
    update services set orders_count = orders_count + 1 where id = r.service_id;
    perform service_order_event(r.id, null, 'auto_completed');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.service_orders_autocomplete() from public, anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 9. "Made with this pack" videos
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.product_videos (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  url        text not null check (length(url) <= 300),
  platform   text not null check (platform in ('tiktok', 'youtube', 'instagram')),
  status     text not null default 'visible' check (status in ('visible', 'hidden')),
  created_at timestamptz not null default now(),
  unique (product_id, url)
);
alter table public.product_videos enable row level security;
drop policy if exists "Visible videos are public" on public.product_videos;
create policy "Visible videos are public" on public.product_videos for select
  using (status = 'visible' or user_id = auth.uid() or public.is_admin());
drop policy if exists "Buyers share their edit" on public.product_videos;
create policy "Buyers share their edit" on public.product_videos for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'visible'
    and url ~* '^https://(www\.|m\.|vm\.)?(tiktok\.com|youtube\.com|youtu\.be|instagram\.com)/'
    and exists (select 1 from purchases p where p.product_id = product_videos.product_id
                and p.buyer_id = auth.uid() and p.status = 'completed')
    and (select count(*) from product_videos v where v.user_id = auth.uid() and v.created_at > now() - interval '1 day') < 10
  );
drop policy if exists "Own videos can be removed" on public.product_videos;
create policy "Own videos can be removed" on public.product_videos for delete to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or exists (select 1 from products p where p.id = product_id and p.seller_id = auth.uid()));
drop policy if exists "Admins hide videos" on public.product_videos;
create policy "Admins hide videos" on public.product_videos for update to authenticated using (public.is_admin());
grant select on public.product_videos to anon, authenticated;
grant insert, delete, update on public.product_videos to authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 10. Promo codes, referrals
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.profiles(id) on delete cascade,
  code        text not null check (code ~ '^[A-Z0-9_-]{3,24}$'),
  percent_off smallint not null check (percent_off between 5 and 90),
  product_id  uuid references public.products(id) on delete cascade,   -- null = all the seller's packs
  max_uses    integer check (max_uses is null or max_uses > 0),
  used_count  integer not null default 0,
  expires_at  timestamptz,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (seller_id, code)
);
alter table public.coupons enable row level security;
drop policy if exists "Sellers manage own coupons" on public.coupons;
create policy "Sellers manage own coupons" on public.coupons for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
grant select, insert, update, delete on public.coupons to authenticated;

create or replace function public.trg_coupon_protect()
returns trigger language plpgsql set search_path = public as $$
begin
  new.code := upper(trim(new.code));
  if current_user in ('authenticated', 'anon') then
    new.used_count := coalesce(old.used_count, 0);
    if new.product_id is not null and not exists (select 1 from products where id = new.product_id and seller_id = new.seller_id) then
      raise exception 'not your product';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists coupon_protect on public.coupons;
create trigger coupon_protect before insert or update on public.coupons for each row execute function public.trg_coupon_protect();

-- Called by the Stripe webhook after a paid checkout (service role only).
create or replace function public.use_coupon(p_seller uuid, p_code text)
returns void language sql security definer set search_path = public as $$
  update coupons set used_count = used_count + 1 where seller_id = p_seller and code = upper(trim(p_code));
$$;
revoke all on function public.use_coupon(uuid, text) from public, anon, authenticated;

-- What a code would take off, per product (the cart shows it before paying).
create or replace function public.check_coupon(p_code text, p_product_ids uuid[])
returns table(product_id uuid, percent_off smallint)
language sql stable security definer set search_path = public as $$
  select p.id, c.percent_off
  from products p
  join coupons c on c.seller_id = p.seller_id and c.code = upper(trim(p_code))
  where p.id = any(p_product_ids) and p.status = 'published'
    and c.active and (c.product_id is null or c.product_id = p.id)
    and (c.expires_at is null or c.expires_at > now())
    and (c.max_uses is null or c.used_count < c.max_uses);
$$;
grant execute on function public.check_coupon(text, uuid[]) to anon, authenticated;

-- Referral: the first link someone opens before signing up gives the referrer
-- half of Nothi's commission on that person's purchases for 30 days.
create or replace function public.set_referrer(p_username text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_ref uuid; v_created timestamptz;
begin
  if auth.uid() is null then return false; end if;
  select created_at into v_created from profiles where id = auth.uid();
  if v_created < now() - interval '2 days' then return false; end if;           -- new accounts only
  select id into v_ref from profiles where lower(username) = lower(trim(p_username));
  if v_ref is null or v_ref = auth.uid() then return false; end if;
  update profiles set referred_by = v_ref, referred_at = now()
   where id = auth.uid() and referred_by is null;
  return found;
end $$;
revoke all on function public.set_referrer(text) from public, anon;
grant execute on function public.set_referrer(text) to authenticated;

create table if not exists public.referral_earnings (
  id                 uuid primary key default gen_random_uuid(),
  purchase_id        uuid unique references public.purchases(id) on delete cascade,
  referrer_id        uuid not null references public.profiles(id) on delete cascade,
  amount_cents       integer not null check (amount_cents >= 0),
  status             text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  stripe_transfer_id text,
  created_at         timestamptz not null default now()
);
alter table public.referral_earnings enable row level security;
drop policy if exists "Referrers read own earnings" on public.referral_earnings;
create policy "Referrers read own earnings" on public.referral_earnings for select to authenticated using (referrer_id = auth.uid());
grant select on public.referral_earnings to authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- 11. Funnel, "since you were away", live sales
-- ═════════════════════════════════════════════════════════════════════════
create or replace function public.log_cart_add(p_product_id uuid, p_device text default 'desktop')
returns void language plpgsql security definer set search_path = public as $$
declare v_seller uuid;
begin
  select seller_id into v_seller from products where id = p_product_id and status = 'published';
  if v_seller is null or v_seller = auth.uid() then return; end if;
  if auth.uid() is not null and exists (select 1 from analytics_events where product_id = p_product_id
       and viewer_id = auth.uid() and event_type = 'add_to_cart' and created_at > now() - interval '1 day') then
    return;
  end if;
  insert into analytics_events(product_id, seller_id, event_type, source, device_type, viewer_id)
  values (p_product_id, v_seller, 'add_to_cart', 'site',
          case when p_device in ('mobile', 'tablet', 'desktop', 'app') then p_device else 'desktop' end, auth.uid());
end $$;
grant execute on function public.log_cart_add(uuid, text) to anon, authenticated;

create or replace function public.seller_funnel(p_days integer default 30)
returns table(product_id uuid, title text, views bigint, cart_adds bigint, sales bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.title,
    (select count(*) from analytics_events e where e.product_id = p.id and e.event_type = 'view'
       and e.created_at > now() - make_interval(days => p_days)),
    (select count(*) from analytics_events e where e.product_id = p.id and e.event_type = 'add_to_cart'
       and e.created_at > now() - make_interval(days => p_days)),
    (select count(*) from purchases s where s.product_id = p.id and s.status = 'completed'
       and s.purchased_at > now() - make_interval(days => p_days))
  from products p where p.seller_id = auth.uid()
  order by 3 desc;
$$;
grant execute on function public.seller_funnel(integer) to authenticated;

-- What happened since the seller last opened their dashboard
create or replace function public.seller_since_last_visit()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_since timestamptz; v jsonb;
begin
  select coalesce(last_dashboard_seen_at, now() - interval '1 day') into v_since from profiles where id = auth.uid();
  select jsonb_build_object(
    'since', v_since,
    'sales', count(*) filter (where coalesce(is_free, false) = false),
    'free_claims', count(*) filter (where coalesce(is_free, false)),
    'earned_cents', coalesce(sum(seller_amount_cents) filter (where coalesce(is_free, false) = false), 0),
    'countries', coalesce(jsonb_agg(distinct buyer_country) filter (where buyer_country is not null), '[]'::jsonb),
    'top_product', (select pr.title from purchases x join products pr on pr.id = x.product_id
                     where x.seller_id = auth.uid() and x.status = 'completed' and x.purchased_at > v_since
                     group by pr.title order by count(*) desc limit 1))
  into v
  from purchases where seller_id = auth.uid() and status = 'completed' and purchased_at > v_since;
  return v;
end $$;
grant execute on function public.seller_since_last_visit() to authenticated;

create or replace function public.mark_dashboard_seen()
returns void language sql security definer set search_path = public as $$
  update profiles set last_dashboard_seen_at = now() where id = auth.uid();
$$;
grant execute on function public.mark_dashboard_seen() to authenticated;

create or replace function public.mark_first_sale_seen()
returns void language sql security definer set search_path = public as $$
  update profiles set first_sale_seen = true where id = auth.uid();
$$;
grant execute on function public.mark_first_sale_seen() to authenticated;

-- Live: sellers receive their new sales and everyone their notifications instantly.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
      execute 'alter publication supabase_realtime add table public.notifications';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'service_order_events') then
      execute 'alter publication supabase_realtime add table public.service_order_events';
    end if;
  end if;
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- 12. Two-factor check before changing where payouts go
-- ═════════════════════════════════════════════════════════════════════════
-- If the account has two-factor turned on, the session must have used it
-- (aal2) to change the PayPal email or the payout method.
create or replace function public.has_verified_2fa(p_user uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.mfa_factors f where f.user_id = p_user and f.status = 'verified');
$$;
revoke all on function public.has_verified_2fa(uuid) from public, anon;
grant execute on function public.has_verified_2fa(uuid) to authenticated;

-- (not "security definer": it must see who is really acting)
create or replace function public.trg_payout_needs_2fa()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.paypal_email is distinct from old.paypal_email or new.payout_method is distinct from old.payout_method)
     and has_verified_2fa(new.id)
     and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'two_factor_required';
  end if;
  return new;
end $$;
drop trigger if exists payout_needs_2fa on public.profiles;
create trigger payout_needs_2fa before update of paypal_email, payout_method on public.profiles
  for each row execute function public.trg_payout_needs_2fa();

-- ═════════════════════════════════════════════════════════════════════════
-- 13. Reports moderation (admins)
-- ═════════════════════════════════════════════════════════════════════════
drop policy if exists "Admins read reports" on public.reports;
create policy "Admins read reports" on public.reports for select to authenticated using (public.is_admin());
drop policy if exists "Admins resolve reports" on public.reports;
create policy "Admins resolve reports" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, update on public.reports to authenticated;

drop policy if exists "Admins review products" on public.products;
create policy "Admins review products" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ═════════════════════════════════════════════════════════════════════════
-- 14. Monthly editing contests
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.contests (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  theme       text not null default '',
  rules       text not null default '',
  prize       text not null default '',
  product_ids uuid[] not null default '{}',
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  winner_entry_id uuid,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);
create table if not exists public.contest_entries (
  id         uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  video_url  text not null check (video_url ~* '^https://(www\.|m\.|vm\.)?(tiktok\.com|youtube\.com|youtu\.be|instagram\.com)/'),
  vote_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (contest_id, user_id)
);
create table if not exists public.contest_votes (
  entry_id   uuid not null references public.contest_entries(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  contest_id uuid not null references public.contests(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, user_id),
  unique (contest_id, user_id)                                  -- one vote per contest
);
alter table public.contests enable row level security;
alter table public.contest_entries enable row level security;
alter table public.contest_votes enable row level security;
drop policy if exists "Contests are public" on public.contests;
create policy "Contests are public" on public.contests for select using (true);
drop policy if exists "Admins manage contests" on public.contests;
create policy "Admins manage contests" on public.contests for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Entries are public" on public.contest_entries;
create policy "Entries are public" on public.contest_entries for select using (true);
drop policy if exists "Members enter open contests" on public.contest_entries;
create policy "Members enter open contests" on public.contest_entries for insert to authenticated
  with check (user_id = auth.uid() and vote_count = 0
              and exists (select 1 from contests c where c.id = contest_id and now() between c.starts_at and c.ends_at));
drop policy if exists "Own entries can be removed" on public.contest_entries;
create policy "Own entries can be removed" on public.contest_entries for delete to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Votes are visible" on public.contest_votes;
create policy "Votes are visible" on public.contest_votes for select using (true);
drop policy if exists "Members vote in open contests" on public.contest_votes;
create policy "Members vote in open contests" on public.contest_votes for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from contest_entries e join contests c on c.id = e.contest_id
                          where e.id = entry_id and e.contest_id = contest_votes.contest_id
                            and e.user_id <> auth.uid() and now() between c.starts_at and c.ends_at));
drop policy if exists "Members change their vote" on public.contest_votes;
create policy "Members change their vote" on public.contest_votes for delete to authenticated using (user_id = auth.uid());
grant select on public.contests, public.contest_entries, public.contest_votes to anon, authenticated;
grant insert, update, delete on public.contests to authenticated;
grant insert, delete on public.contest_entries, public.contest_votes to authenticated;

create or replace function public.trg_contest_votes_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update contest_entries set vote_count = vote_count + 1 where id = new.entry_id;
  else update contest_entries set vote_count = greatest(vote_count - 1, 0) where id = old.entry_id; end if;
  return null;
end $$;
drop trigger if exists contest_votes_count on public.contest_votes;
create trigger contest_votes_count after insert or delete on public.contest_votes
  for each row execute function public.trg_contest_votes_count();

-- ═════════════════════════════════════════════════════════════════════════
-- 15. Emails (few, and each can be turned off) + scheduled jobs
-- ═════════════════════════════════════════════════════════════════════════
-- Each email is queued once (unique key) and sent by the send-email function.
create table if not exists public.email_queue (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('receipt', 'guardian_consent', 'weekly_summary', 'order_update')),
  user_id    uuid,
  ref_id     uuid,
  dedupe_key text unique,
  status     text not null default 'queued' check (status in ('queued', 'sent', 'skipped', 'failed')),
  error      text,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);
alter table public.email_queue enable row level security;
revoke all on public.email_queue from anon, authenticated;

create or replace function public.queue_email(p_kind text, p_user uuid, p_ref uuid, p_key text default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  insert into email_queue(kind, user_id, ref_id, dedupe_key)
  values (p_kind, p_user, p_ref, coalesce(p_key, p_kind || ':' || coalesce(p_ref::text, p_user::text) ||
          case when p_kind = 'guardian_consent' then ':' || to_char(now(), 'YYYYMMDDHH24') else '' end))
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then return; end if;
  begin
    perform net.http_post(
      url := 'https://wmnueemuldnhwzukckyi.supabase.co/functions/v1/send-email',
      body := jsonb_build_object('id', v_id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  exception when others then
    raise warning 'queue_email: %', sqlerrm;
  end;
end $$;
revoke all on function public.queue_email(text, uuid, uuid, text) from public, anon, authenticated;

-- Receipt for each paid checkout (one email per payment, not per item)
create or replace function public.trg_receipt_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and coalesce(new.is_free, false) = false and new.bundle_purchase_id is null
     and new.stripe_payment_intent_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    perform queue_email('receipt', new.buyer_id, new.id, 'receipt:' || new.stripe_payment_intent_id);
  end if;
  return new;
end $$;
drop trigger if exists receipt_email on public.purchases;
create trigger receipt_email after insert or update of status on public.purchases
  for each row execute function public.trg_receipt_email();

-- Monday morning summary: only sellers who sold something last week and kept it on.
create or replace function public.queue_weekly_summaries()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select distinct p.seller_id from purchases p join profiles pr on pr.id = p.seller_id
           where p.status = 'completed' and coalesce(p.is_free, false) = false
             and p.purchased_at > now() - interval '7 days'
             and coalesce((pr.notif_prefs ->> 'email_weekly')::boolean, true) loop
    perform queue_email('weekly_summary', r.seller_id, null, 'weekly:' || r.seller_id || ':' || to_char(now(), 'IYYY-IW'));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.queue_weekly_summaries() from public, anon, authenticated;

-- Scheduled jobs (needs the pg_cron extension: Database → Extensions → pg_cron)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('nothi-orders-autocomplete', '17 * * * *', 'select public.service_orders_autocomplete()');
    perform cron.schedule('nothi-weekly-summary', '0 7 * * 1', 'select public.queue_weekly_summaries()');
  else
    raise notice 'pg_cron is not enabled: turn it on, then run the two cron.schedule lines at the end of docs/APPLIQUER-NOTHI-V2.md';
  end if;
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- Public product view: + reference price, version, requirements, files, bundles
-- ═════════════════════════════════════════════════════════════════════════
create or replace view public.public_products as
 select p.id, p.title, p.description, p.price, p.category, p.video_url, p.images, p.media, p.status,
    p.seller_id, p.software, p.style, p.created_at, p.updated_at, p.reviews_count, p.rating,
    p.boosted_until > timezone('utc'::text, now()) as is_boosted,
    ((- ((p.sales_count + 10)::numeric * (1.0 + coalesce(p.rating, 0::numeric) / 5.0) *
        case when p.boosted_until > timezone('utc'::text, now()) then 1.5 else 1.0 end)) * 1000::numeric)::bigint as popular_rank,
    pr.username as creator_username, pr.avatar_url as creator_avatar, pr.bio as creator_bio,
    case when pr.sales_count >= 200 then 'platinum'::text when pr.sales_count >= 50 then 'gold'::text
         when pr.sales_count >= 10 then 'silver'::text else 'bronze'::text end as tier,
    pr.plan = 'pro'::text and pr.show_pro_badge as creator_is_pro,
    active_sale_price(p.price, p.sale_price, p.sale_ends_at) as sale_price,
    case when active_sale_price(p.price, p.sale_price, p.sale_ends_at) is not null then p.sale_ends_at else null::timestamptz end as sale_ends_at,
    p.file_size, p.format,
    (p.sales_count + 10)::numeric * (1.0 + coalesce(p.rating, 0::numeric) / 5.0) *
        case when p.boosted_until > timezone('utc'::text, now()) then 1.5 else 1.0 end as popular_score,
    coalesce(active_sale_price(p.price, p.sale_price, p.sale_ends_at), p.price) as effective_price,
    p.sales_count,
    coalesce(pr.level, 1) as creator_level,
    -- v2
    case when active_sale_price(p.price, p.sale_price, p.sale_ends_at) is not null
         then reference_price(p.id) end as reference_price,
    p.version, p.requirements, p.files_list, p.bundle_product_ids, p.pay_what_you_want, p.compare_media
   from products p
     join profiles pr on p.seller_id = pr.id
  where p.status = 'published'::text and not p.needs_review;
