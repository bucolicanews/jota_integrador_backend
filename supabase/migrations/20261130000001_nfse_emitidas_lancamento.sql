-- Lançamento contábil automático na emissão de NFS-e própria -- mesmo padrão de
-- configuracoes_lancamentos_esocial (par fixo de contas por empresa, escolhidas pelo
-- contador, nunca inferidas na emissão). Config ausente = situacao_lancamento continua
-- 'sem_lancamento' e o botão manual "Efetuar lançamento" aparece no frontend.

alter table notas_fiscais_emitidas
  add column situacao_lancamento text not null default 'sem_lancamento'
    check (situacao_lancamento in ('sem_lancamento', 'com_lancamento'));

create table configuracoes_lancamentos_nfse_emitida (
  empresa_id uuid primary key references empresas(id),
  -- Emissão de NFS-e é sempre receita de serviço prestado -- só 1 par de contas, ao
  -- contrário de configuracoes_lancamentos_notas_fiscais que tem entrada/saída.
  conta_ativo_id uuid not null references plano_contas(id),
  conta_receita_id uuid not null references plano_contas(id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);

comment on table configuracoes_lancamentos_nfse_emitida is 'Contas escolhidas pelo contador pra o lançamento automático gerado quando uma NFS-e emitida é transmitida com sucesso ou conciliada externamente.';

alter table configuracoes_lancamentos_nfse_emitida enable row level security;
create policy configuracoes_lancamentos_nfse_emitida_deny on configuracoes_lancamentos_nfse_emitida for all using (false) with check (false);
