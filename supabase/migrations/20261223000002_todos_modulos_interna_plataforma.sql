-- Migration anterior (20261223000001) ainda deixou de fora 'tarefas', 'usuarios' e
-- 'ponto_eletronico' -- faltava conferir TODA chave `modulo:` usada em MenuLateral.tsx, não
-- só as óbvias. Documentado desde sempre (memória do projeto): "interna_plataforma: sempre
-- todos os módulos, incondicional" -- lista completa de uma vez, pra não repetir esse
-- whack-a-mole de novo a cada módulo novo que o frontend ganhar.
create or replace function empresa_modulos_liberados(p_empresa_id uuid)
returns text[]
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma'
      then array[
        'contratos', 'documentos_societarios', 'conciliacao_bancaria', 'protocolos', 'bancos', 'relatorios', 'sped',
        'fiscal', 'fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo',
        'lancamentos', 'contas_a_pagar', 'contas_a_receber', 'plano_contas', 'historicos', 'clientes', 'fornecedores',
        'tarefas', 'usuarios', 'ponto_eletronico'
      ]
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
