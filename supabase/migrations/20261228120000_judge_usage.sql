-- Daily usage counters for the AI judge, protecting the free AI quotas.
-- One row per (key, UTC day). key = a device id, or '*' for the global total.
create table if not exists public.judge_usage (
  key   text not null,
  day   date not null,
  count integer not null default 0,
  primary key (key, day)
);

-- Row level security on with no policies: only the service role (the Edge Function) can touch it.
alter table public.judge_usage enable row level security;

-- Atomically checks the limits and, if allowed, adds `p_cost` judgments.
-- Returns 'ok', 'device' (this device hit its limit) or 'global' (the whole app hit its limit).
create or replace function public.judge_usage_hit(
  p_device text,
  p_cost integer,
  p_device_limit integer,
  p_global_limit integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'utc')::date;
  used_global integer;
  used_device integer;
begin
  -- Serialize concurrent calls for the same day so counts can't overshoot.
  perform pg_advisory_xact_lock(hashtext('judge_usage:' || today::text));

  select count into used_global from judge_usage where key = '*' and day = today;
  if coalesce(used_global, 0) + p_cost > p_global_limit then
    return 'global';
  end if;

  select count into used_device from judge_usage where key = p_device and day = today;
  if coalesce(used_device, 0) + p_cost > p_device_limit then
    return 'device';
  end if;

  insert into judge_usage (key, day, count) values (p_device, today, p_cost)
    on conflict (key, day) do update set count = judge_usage.count + excluded.count;
  insert into judge_usage (key, day, count) values ('*', today, p_cost)
    on conflict (key, day) do update set count = judge_usage.count + excluded.count;

  -- Keep the table tiny: forget counts older than a week.
  delete from judge_usage where day < today - 7;
  return 'ok';
end;
$$;

revoke all on function public.judge_usage_hit(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.judge_usage_hit(text, integer, integer, integer) to service_role;
