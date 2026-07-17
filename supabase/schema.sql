-- HemoPulse — schema migration (revision 3)
--
-- Fixes two remaining structural bugs found by live end-to-end testing:
--   1. banks has no lat/lng/address/phone — needed for distance ranking,
--      conflict detection, and the assignment engine. Additive only.
--   2. events has no `type` column, and its `request_id` is uuid instead
--      of bigint (requests.id is bigint). events is empty (0 rows) and
--      nothing references events.id, so it's dropped and recreated clean.
--
-- Everything else (bank_stock, requests, verifications, donors,
-- sos_broadcasts) already matches the app's code exactly — confirmed by
-- a full live E2E test (request -> verification -> confirm -> donor SOS),
-- test rows inserted and cleaned up.

-- ---------------------------------------------------------------------------
-- 1. banks — additive only, no drop. 5 real rows untouched.
-- ---------------------------------------------------------------------------

alter table banks add column if not exists address text;
alter table banks add column if not exists lat double precision;
alter table banks add column if not exists lng double precision;
alter table banks add column if not exists phone text;

-- Placeholder Chennai-area coordinates — APPROXIMATE. Replace with the
-- real addresses for each bank when you have them.
update banks set lat = 13.0604, lng = 80.2496 where name = 'Apollo';
update banks set lat = 13.0784, lng = 80.2750 where name = 'Rajiv Gandhi Govt Hospital';
update banks set lat = 13.0350, lng = 80.2100 where name = 'CityCare';
update banks set lat = 13.0067, lng = 80.2206 where name = 'Lifeline';
update banks set lat = 13.0500, lng = 80.2350 where name = 'Hope Hospital';

-- ---------------------------------------------------------------------------
-- 2. events — empty table, safe to drop and recreate with the right shape.
-- ---------------------------------------------------------------------------

drop table if exists events cascade;

create table events (
  id uuid primary key default gen_random_uuid(),
  request_id bigint references requests(id) on delete cascade,
  type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table events enable row level security;
create policy "public read events" on events for select using (true);
create policy "public insert events" on events for insert with check (true);
