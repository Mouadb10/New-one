-- 1) Enable the extensions (safe to run more than once)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2) Run the cron function every 5 minutes.
--    Replace PASTE_CRON_SECRET_HERE with the CRON_SECRET value (same one you added in Edge Function secrets).
select cron.schedule('hna-cron', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://ypdnhlezyyjcdmtkgera.supabase.co/functions/v1/cron',
    headers := jsonb_build_object('x-cron-secret', 'PASTE_CRON_SECRET_HERE', 'Content-Type', 'application/json'),
    body := '{}'::jsonb)
$$);
