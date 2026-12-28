-- Todo dia, às 15h20 de Brasília, o banco chama a função que confere os desejos com link da Steam.
create extension if not exists pg_net;
create extension if not exists pg_cron;
grant execute on function public.juntar(jsonb, jsonb), public.mudar_doc(text, text, jsonb) to service_role;
insert into public.segredos values ('cron', jsonb_build_object('senha', gen_random_uuid()::text || gen_random_uuid()::text)) on conflict do nothing;
select cron.schedule('promocoes-steam', '20 18 * * *', $$
  select net.http_post(url := 'https://zngssrmbclppvphbsuxj.supabase.co/functions/v1/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valor->>'senha' from public.segredos where nome = 'cron')),
    body := '{}'::jsonb, timeout_milliseconds := 30000) $$);
