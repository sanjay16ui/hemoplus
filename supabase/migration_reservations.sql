-- HemoPulse — additive migration: reservations table
-- Does not touch banks, requests, donors, verifications, sos_broadcasts,
-- bank_stock, or events. Safe to run alongside the existing schema.

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  request_id bigint not null references requests(id) on delete cascade,
  bank_id bigint not null references banks(id) on delete cascade,
  blood_type text not null check (blood_type in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  quantity int not null check (quantity > 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  status text not null default 'active' check (status in ('active','expired','fulfilled'))
);

create index if not exists reservations_request_idx on reservations (request_id);
create index if not exists reservations_bank_idx on reservations (bank_id);

alter table reservations enable row level security;
create policy "public read reservations" on reservations for select using (true);
create policy "public insert reservations" on reservations for insert with check (true);
create policy "public update reservations" on reservations for update using (true);
