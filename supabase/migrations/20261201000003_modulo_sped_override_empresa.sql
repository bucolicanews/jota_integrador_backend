-- SPED (Fiscal/Contábil/Contribuições, chave única "sped") entra no catálogo de módulos
-- licenciáveis (ver MODULOS_LICENCIAVEIS em plano.ts). Diferente de contadores (que já têm
-- override via modulos_liberados), empresa-cliente nunca teve override próprio -- só
-- planos.modulos via assinatura. Esta migration adiciona esse override, ADITIVO sobre o
-- plano (nunca substitui, só soma), pro admin poder liberar SPED (ou qualquer outro módulo)
-- pontualmente numa empresa sem precisar mudar o plano dela inteiro.
alter table empresas add column modulos_liberados text[] not null default '{}';

comment on column empresas.modulos_liberados is 'Override aditivo sobre planos.modulos (via assinatura) -- só pra empresas tipo cliente. Editável só pelo admin (PATCH /empresas/:id/modulos-liberados). Nunca usado pra interna_contador/interna_plataforma (essas já têm resolução própria em empresa_tem_modulo).';

create or replace function empresa_tem_modulo(p_empresa_id uuid, p_modulo text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma' then true
    when (select tipo from empresas where id = p_empresa_id) = 'interna_contador' then
      exists (
        select 1 from contadores c
        join empresas e on e.contador_id = c.id
        where e.id = p_empresa_id and p_modulo = any(c.modulos_liberados)
      )
    else
      exists (
        select 1 from assinaturas a
        join planos p on p.id = a.plano_id
        where a.empresa_id = p_empresa_id and a.status = 'ativa' and p_modulo = any(p.modulos)
      )
      or exists (
        select 1 from empresas e where e.id = p_empresa_id and p_modulo = any(e.modulos_liberados)
      )
  end
$$;

create or replace function empresa_modulos_liberados(p_empresa_id uuid)
returns text[]
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma'
      then array['contratos', 'documentos_societarios', 'conciliacao_bancaria', 'protocolos', 'bancos', 'relatorios', 'fiscal', 'sped']
    when (select tipo from empresas where id = p_empresa_id) = 'interna_contador'
      then coalesce(
        (select c.modulos_liberados from contadores c join empresas e on e.contador_id = c.id where e.id = p_empresa_id),
        array[]::text[]
      )
    else (
      coalesce(
        (
          select p.modulos
          from assinaturas a
          join planos p on p.id = a.plano_id
          where a.empresa_id = p_empresa_id and a.status = 'ativa'
          limit 1
        ),
        array[]::text[]
      )
      ||
      coalesce((select e.modulos_liberados from empresas e where e.id = p_empresa_id), array[]::text[])
    )
  end
$$;
