-- Run this in Supabase SQL Editor before testing the new report details features.

alter table users
  add column if not exists avatarurl text,
  add column if not exists avatarpath text;

alter table reports
  add column if not exists screenshoturl text,
  add column if not exists screenshotpath text;

create table if not exists report_trades (
  id text primary key,
  reportid text not null references reports(id) on delete cascade,
  userid text not null references users(id) on delete cascade,
  assettype text not null default 'stock',
  side text not null default 'buy',
  symbol text,
  name text not null,
  price numeric,
  quantity numeric,
  unit text not null default '手',
  tradedat timestamptz,
  note text,
  createdat timestamptz not null default now()
);

create index if not exists report_trades_reportid_idx on report_trades(reportid);
create index if not exists report_trades_userid_idx on report_trades(userid);

create table if not exists benchmark_indices (
  id text primary key,
  name text not null,
  secid text not null,
  enabled boolean not null default true,
  sortorder integer not null default 0
);

create table if not exists benchmark_quotes (
  id text primary key,
  indexid text not null references benchmark_indices(id) on delete cascade,
  date date not null,
  close numeric not null,
  pctchange numeric,
  createdat timestamptz not null default now(),
  unique(indexid, date)
);

insert into benchmark_indices (id, name, secid, sortorder) values
  ('csi300', '沪深300', '1.000300', 1),
  ('csi500', '中证500', '1.000905', 2),
  ('sse', '上证指数', '1.000001', 3),
  ('chinext', '创业板指', '0.399006', 4),
  ('csi1000', '中证1000', '1.000852', 5)
on conflict (id) do update set
  name = excluded.name,
  secid = excluded.secid,
  sortorder = excluded.sortorder,
  enabled = true;

-- Storage bucket must also exist and be public-read. Uploads are performed server-side with SUPABASE_SERVICE_ROLE_KEY, not anonymous client writes.\n-- Dashboard -> Storage -> New bucket -> report-screenshots -> Public bucket.\n-- Local/EdgeOne env must define SUPABASE_SERVICE_ROLE_KEY for screenshot uploads.

