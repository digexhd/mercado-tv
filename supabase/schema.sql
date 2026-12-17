-- =====================================================================
-- MERCADO TV — estrutura do banco (cole tudo no SQL Editor do Supabase
-- e clique em "Run").
--
-- Cada login é um "mercado": enxerga só as próprias promoções,
-- apresentações, arquivos e TVs. Para dar acesso a outro mercado,
-- crie um novo usuário em Authentication → Users.
-- =====================================================================

-- ---------- Registros (promoções, fundos, mídias, config, apresentações) ----------
create table if not exists public.registros (
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  tipo text not null,                 -- 'promocao' | 'fundo' | 'midia' | 'config' | 'apresentacao' | 'publicado'
  id text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (dono, tipo, id)
);

alter table public.registros enable row level security;
grant select, insert, update, delete on public.registros to authenticated;

drop policy if exists "dono le" on public.registros;
drop policy if exists "dono escreve" on public.registros;
create policy "dono le" on public.registros for select to authenticated using (dono = auth.uid());
create policy "dono escreve" on public.registros for all to authenticated using (dono = auth.uid()) with check (dono = auth.uid());

-- ---------- Televisões ----------
create table if not exists public.tvs (
  id uuid primary key default gen_random_uuid(),
  dono uuid references auth.users on delete cascade, -- vazio até ser vinculada
  token uuid not null default gen_random_uuid(),     -- segredo guardado só na TV
  codigo text not null,                              -- código de pareamento mostrado na tela
  vinculada boolean not null default false,
  nome text not null default 'TV',
  apresentacao_id text,                              -- null = usa a apresentação principal
  comando jsonb not null default '{"seq":0,"acao":null}',
  info jsonb not null default '{}',                  -- o que a TV está fazendo agora
  visto_em timestamptz not null default now(),
  criado_em timestamptz not null default now()
);
create unique index if not exists tvs_codigo_pendente on public.tvs (codigo) where not vinculada;

alter table public.tvs enable row level security;
grant select, update, delete on public.tvs to authenticated;
drop policy if exists "dono gerencia tvs" on public.tvs;
create policy "dono gerencia tvs" on public.tvs for all to authenticated using (dono = auth.uid()) with check (dono = auth.uid());

-- A TV pede um código de pareamento (não precisa de login)
create or replace function public.tv_registrar()
returns json language plpgsql security definer set search_path = public as $$
declare v_codigo text; v_tv tvs;
begin
  delete from tvs where not vinculada and criado_em < now() - interval '1 day';
  loop
    v_codigo := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from tvs where codigo = v_codigo and not vinculada);
  end loop;
  insert into tvs (codigo) values (v_codigo) returning * into v_tv;
  return json_build_object('id', v_tv.id, 'token', v_tv.token, 'codigo', v_tv.codigo);
end $$;

-- O painel (logado) vincula a TV pelo código: ela passa a ser deste mercado
create or replace function public.tv_vincular(p_codigo text, p_nome text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then return false; end if;
  update tvs set vinculada = true, dono = auth.uid(), nome = coalesce(nullif(p_nome, ''), 'TV')
   where codigo = p_codigo and not vinculada
   returning id into v_id;
  return v_id is not null;
end $$;

-- A TV pergunta: estou vinculada? o que devo tocar? tem algum comando?
create or replace function public.tv_estado(p_token uuid, p_info jsonb default '{}')
returns json language plpgsql security definer set search_path = public as $$
declare v_tv tvs; v_apres text; v_pub jsonb; v_config jsonb;
begin
  update tvs set visto_em = now(), info = coalesce(p_info, '{}') where token = p_token returning * into v_tv;
  if v_tv.id is null then
    return json_build_object('existe', false);
  end if;
  if not v_tv.vinculada then
    return json_build_object('existe', true, 'vinculada', false, 'codigo', v_tv.codigo);
  end if;
  select dados into v_config from registros where dono = v_tv.dono and tipo = 'config' and id = 'geral';
  v_apres := coalesce(v_tv.apresentacao_id, v_config->>'apresentacaoAtiva');
  select dados into v_pub from registros where dono = v_tv.dono and tipo = 'publicado' and id = v_apres;
  return json_build_object(
    'existe', true, 'vinculada', true, 'id', v_tv.id, 'nome', v_tv.nome,
    'publicado', v_pub, 'comando', v_tv.comando, 'audio', v_config->'audio'
  );
end $$;

revoke all on function public.tv_registrar() from public;
revoke all on function public.tv_estado(uuid, jsonb) from public;
revoke all on function public.tv_vincular(text, text) from public;
grant execute on function public.tv_registrar() to anon, authenticated;
grant execute on function public.tv_estado(uuid, jsonb) to anon, authenticated;
grant execute on function public.tv_vincular(text, text) to authenticated;

-- ---------- Arquivos (imagens, vídeos, músicas) ----------
-- Leitura pública (nomes aleatórios, a TV baixa sem login).
-- Cada mercado só envia/apaga dentro da própria pasta: <id do usuário>/...
insert into storage.buckets (id, name, public)
values ('midia', 'midia', true)
on conflict (id) do update set public = true;

drop policy if exists "logados enviam midia" on storage.objects;
drop policy if exists "logados alteram midia" on storage.objects;
drop policy if exists "logados apagam midia" on storage.objects;
drop policy if exists "dono envia midia" on storage.objects;
drop policy if exists "dono altera midia" on storage.objects;
drop policy if exists "dono apaga midia" on storage.objects;
create policy "dono envia midia" on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "dono altera midia" on storage.objects for update to authenticated
  using (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "dono apaga midia" on storage.objects for delete to authenticated
  using (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
