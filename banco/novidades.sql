-- Cada coisa nova que um adiciona chama a função que avisa o celular do outro.
-- Só vale pro que os dois já veem: o que fica em data/users/ nunca passa por aqui.
create function public.avisar_novidade() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return null; end if;
  -- Tarefa pra outra pessoa já é avisada pelo app na hora de salvar.
  if new.col = 'tasks' and not exists (select 1 from public.docs p where p.col = 'people' and p.id = auth.uid()::text and p.data->>'who' = new.data->>'for') then return null; end if;
  -- As compras do cardápio entram todas de uma vez; o aviso é o do cardápio.
  if new.col = 'groceries' and new.data->>'plan' = 'true' then return null; end if;
  if new.col = 'prices' and not starts_with(new.id, 'x') then return null; end if;
  perform net.http_post(url := 'https://zngssrmbclppvphbsuxj.supabase.co/functions/v1/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valor->>'senha' from public.segredos where nome = 'cron')),
    body := jsonb_build_object('novo', jsonb_build_object('col', new.col, 'id', new.id, 'uid', auth.uid())), timeout_milliseconds := 30000);
  return null;
exception when others then return null; -- o aviso nunca pode impedir de salvar
end $$;
revoke all on function public.avisar_novidade() from public, anon, authenticated;
create trigger novidade after insert on public.docs for each row
  when (new.col in ('expenses', 'groceries', 'wishes', 'tasks', 'savings', 'prices', 'meals', 'contas')) execute function public.avisar_novidade();
create trigger novidade_cardapio after update on public.docs for each row
  when (new.col = 'meals' and new.data->'at' is distinct from old.data->'at') execute function public.avisar_novidade();
