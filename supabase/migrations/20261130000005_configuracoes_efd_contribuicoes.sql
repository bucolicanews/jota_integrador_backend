-- Dados exigidos pelo arquivo EFD Contribuições (registros 0000/0100/0110/0140, Guia Prático
-- v1.35) que não existem em nenhuma tabela hoje: UF/IE da empresa (nunca precisou até agora --
-- ver uf_emitente/inscricao_municipal em notas_fiscais/empresas, que são de outro contexto),
-- indicador de atividade/regime de apuração (cumulativo x não-cumulativo -- decide COD_INC_TRIB
-- e se a geração desta versão é permitida, só cumulativo implementado), e o contabilista
-- responsável pela escrituração (CPF/CRC -- conceito específico do SPED, diferente de
-- empresas.crc, que só existe pra contador-pessoa-física-como-empresa-interna).
-- Fica numa config dedicada (mesmo padrão de configuracoes_lancamentos_*) em vez de inchar
-- a tabela empresas com campos que só essa obrigação usa.

create table configuracoes_efd_contribuicoes (
  empresa_id uuid primary key references empresas(id),
  uf text,
  inscricao_estadual text,
  -- Registro 0000 campo 14 (IND_ATIV): 0-Industrial, 1-Prestador de serviços, 2-Comércio,
  -- 3-Parágrafos 6º/8º/9º art.3º Lei 9.718/98, 4-Imobiliária, 9-Outros.
  indicador_atividade text not null default '2' check (indicador_atividade in ('0', '1', '2', '3', '4', '9')),
  -- Registro 0110 campo 02 (COD_INC_TRIB): só 'cumulativo' implementado nesta versão --
  -- 'nao_cumulativo' bloqueia a geração (GerarEfdContribuicoesUseCase), nunca gera M100/M105
  -- de crédito com número chutado.
  regime_apuracao text not null default 'cumulativo' check (regime_apuracao in ('cumulativo', 'nao_cumulativo')),
  contabilista_nome text,
  contabilista_cpf text,
  contabilista_crc text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);

comment on table configuracoes_efd_contribuicoes is 'Dados cadastrais/fiscais exigidos pelo arquivo EFD Contribuições que não existem em nenhuma outra tabela -- ver GerarEfdContribuicoesUseCase.';

alter table configuracoes_efd_contribuicoes enable row level security;
create policy configuracoes_efd_contribuicoes_deny on configuracoes_efd_contribuicoes for all using (false) with check (false);
