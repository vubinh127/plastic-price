-- Chạy file này trong Supabase -> SQL Editor

create table if not exists subscribers (
  chat_id bigint primary key,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists alerts (
  event_key text primary key,          -- VD: 2026-12-15:day_open
  event text not null,
  status text not null default 'sending', -- sending | sent | skipped
  message text,
  data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists alerts_created_at_idx on alerts (created_at desc);

-- Bật RLS, không tạo policy: chỉ server (service role key) mới đọc/ghi được
alter table subscribers enable row level security;
alter table alerts enable row level security;
