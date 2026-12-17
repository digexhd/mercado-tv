-- =====================================================================
-- MERCADO TV — estrutura do banco (cole tudo no SQL Editor do Supabase
-- e clique em "Run"). Pode rodar de novo sem problema.
-- =====================================================================

-- ---------- Registros do painel (promoções, fundos, mídias, config, apresentações) ----------
create table if not exists public.registros (
  tipo text not null,                 -- 'promocao' | 'fundo' | 'midia' | 'config' | 'apresentacao' | 'publicado'
  id text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (tipo, id)
);

alter table public.registros enable row level security;
grant select, insert, update, delete on public.registros to authenticated;

-- Todos os usuários logados (você e seu pai) enxergam e editam os mesmos dados.
drop policy if exists "logados leem" on public.registros;
drop policy if exists "logados escrevem" on public.registros;
create policy "logados leem" on public.registros for select to authenticated using (true);
create policy "logados escrevem" on public.registros for all to authenticated using (true) with check (true);

-- ---------- Televisões ----------
create table if not exists public.tvs (
  id uuid primary key default gen_random_uuid(),
  token uuid not null default gen_random_uuid(),     -- segredo guardado só na TV
  codigo text not null,                              -- código de pareamento mostrado na tela
  vinculada boolean not null default false,
  nome text not null default 'TV',
  apresentacao_id text,                              -- null = usa a apresentação ativa geral
  comando jsonb not null default '{"seq":0,"acao":null}',
  info jsonb not null default '{}',                  -- o que a TV está fazendo agora
  visto_em timestamptz not null default now(),
  criado_em timestamptz not null default now()
);
create unique index if not exists tvs_codigo_pendente on public.tvs (codigo) where not vinculada;

alter table public.tvs enable row level security;
grant select, insert, update, delete on public.tvs to authenticated;
drop policy if exists "logados gerenciam tvs" on public.tvs;
create policy "logados gerenciam tvs" on public.tvs for all to authenticated using (true) with check (true);
-- Obs.: a TV não acessa a tabela direto; ela usa as funções abaixo com o token dela.

-- A TV pede um código de pareamento
create or replace function public.tv_registrar()
returns json language plpgsql security definer set search_path = public as $$
declare v_codigo text; v_tv tvs;
begin
  -- limpa pedidos antigos que nunca foram vinculados
  delete from tvs where not vinculada and criado_em < now() - interval '1 day';
  loop
    v_codigo := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from tvs where codigo = v_codigo and not vinculada);
  end loop;
  insert into tvs (codigo) values (v_codigo) returning * into v_tv;
  return json_build_object('id', v_tv.id, 'token', v_tv.token, 'codigo', v_tv.codigo);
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
  select dados into v_config from registros where tipo = 'config' and id = 'geral';
  v_apres := coalesce(v_tv.apresentacao_id, v_config->>'apresentacaoAtiva');
  select dados into v_pub from registros where tipo = 'publicado' and id = v_apres;
  return json_build_object(
    'existe', true, 'vinculada', true, 'id', v_tv.id, 'nome', v_tv.nome,
    'publicado', v_pub, 'comando', v_tv.comando, 'audio', v_config->'audio'
  );
end $$;

revoke all on function public.tv_registrar() from public;
revoke all on function public.tv_estado(uuid, jsonb) from public;
grant execute on function public.tv_registrar() to anon, authenticated;
grant execute on function public.tv_estado(uuid, jsonb) to anon, authenticated;

-- ---------- Arquivos (imagens, vídeos, músicas) ----------
-- Bucket público para leitura: os nomes dos arquivos são aleatórios e
-- só usuários logados podem enviar ou apagar.
insert into storage.buckets (id, name, public)
values ('midia', 'midia', true)
on conflict (id) do update set public = true;

drop policy if exists "logados enviam midia" on storage.objects;
drop policy if exists "logados alteram midia" on storage.objects;
drop policy if exists "logados apagam midia" on storage.objects;
create policy "logados enviam midia" on storage.objects for insert to authenticated with check (bucket_id = 'midia');
create policy "logados alteram midia" on storage.objects for update to authenticated using (bucket_id = 'midia');
create policy "logados apagam midia" on storage.objects for delete to authenticated using (bucket_id = 'midia');
