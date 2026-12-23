set local lock_timeout = '5s';
alter table public.users enable row level security;
alter table public.reports enable row level security;
alter table public.report_trades enable row level security;
alter table public.benchmark_indices enable row level security;
alter table public.benchmark_quotes enable row level security;
revoke all privileges on table public.users, public.reports, public.report_trades, public.benchmark_indices, public.benchmark_quotes from public, anon, authenticated;
