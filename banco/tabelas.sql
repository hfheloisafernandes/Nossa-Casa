-- Banco do app da casa. Um documento por linha, separado por coleção.
-- Só quem está em "membros" lê ou grava; o que fica em data/users/<id> é só do dono.
create table public.membros (uid uuid primary key references auth.users(id) on delete cascade);
create table public.docs (
  chave uuid primary key default gen_random_uuid(),
  col text not null check (length(col) between 1 and 200),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 100000),
  mudou timestamptz not null default now(),
  unique (col, id)
);
create table public.avisos (endpoint text primary key, uid uuid not null references auth.users(id) on delete cascade, sub jsonb not null);
create table public.segredos (nome text primary key, valor jsonb not null);

alter table public.membros enable row level security;
alter table public.docs enable row level security;
alter table public.avisos enable row level security;
alter table public.segredos enable row level security;

revoke all on public.membros, public.docs, public.avisos, public.segredos from anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant all on public.membros, public.docs, public.avisos, public.segredos to service_role;

create function public.membro() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros m where m.uid = auth.uid()) $$;
revoke all on function public.membro() from public, anon;
grant execute on function public.membro() to authenticated;

create function public.pode_ler(col text) returns boolean language sql stable set search_path = '' as
$$ select public.membro() and (not starts_with(col, 'data/') or starts_with(col, 'data/users/' || auth.uid()::text || '/')) $$;
create function public.pode_gravar(col text, id text) returns boolean language sql stable set search_path = '' as
$$ select public.pode_ler(col) and col <> 'config' and (col <> 'people' or id = auth.uid()::text) $$;
revoke all on function public.pode_ler(text), public.pode_gravar(text, text) from public, anon;
grant execute on function public.pode_ler(text), public.pode_gravar(text, text) to authenticated;

create policy ler on public.docs for select to authenticated using (public.pode_ler(col));
create policy criar on public.docs for insert to authenticated with check (public.pode_gravar(col, id));
create policy mudar on public.docs for update to authenticated using (public.pode_gravar(col, id)) with check (public.pode_gravar(col, id));
create policy apagar on public.docs for delete to authenticated using (public.pode_gravar(col, id));

-- Junta um pedaço ao documento, campo a campo, sem apagar o que a outra pessoa mudou ao mesmo tempo.
create function public.juntar(a jsonb, b jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then return b; end if;
  for k, v in select * from jsonb_each(b) loop a := jsonb_set(a, array[k], public.juntar(a -> k, v)); end loop;
  return a;
end $$;
create function public.mudar_doc(c text, i text, parte jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare r jsonb;
begin
  update public.docs d set data = public.juntar(d.data, parte), mudou = now() where d.col = c and d.id = i returning d.data into r;
  if r is null then raise exception 'documento não existe'; end if;
  return r;
end $$;
revoke all on function public.juntar(jsonb, jsonb), public.mudar_doc(text, text, jsonb) from public, anon;
grant execute on function public.juntar(jsonb, jsonb), public.mudar_doc(text, text, jsonb) to authenticated;

alter publication supabase_realtime add table public.docs;
