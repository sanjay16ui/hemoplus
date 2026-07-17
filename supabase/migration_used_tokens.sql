-- HemoPulse — additive migration: used_tokens table (Donation QR Confirmation)
-- Does not touch any existing table. Safe to run alongside the current schema.

create table if not exists used_tokens (
  token_hash text primary key,
  used_at timestamptz not null default now()
);

alter table used_tokens enable row level security;
create policy "public read used_tokens" on used_tokens for select using (true);
create policy "public insert used_tokens" on used_tokens for insert with check (true);
