-- Dados exigidos pelo arquivo EFD ICMS/IPI (SPED Fiscal, registro 0000, Guia Prático
-- v3.2.3) que não existem em nenhuma tabela hoje -- mesmo padrão de
-- configuracoes_efd_contribuicoes: config dedicada em vez de inchar a tabela empresas.
create table configuracoes_efd_icms_ipi (
  empresa_id uuid primary key references empresas(id),
  uf text,
  inscricao_estadual text,
  -- Registro 0000 campo 15 (IND_ATIV): 0-Industrial ou equiparado a industrial,
  -- 1-Outros. Decide se o Bloco E emite E500/E510/E520 (apuração do IPI) -- só se '0'.
  indicador_atividade text not null default '1' check (indicador_atividade in ('0', '1')),
  -- Registro 0000 campo 14 (IND_PERFIL): perfil de apresentação do arquivo definido pelo
  -- Fisco Estadual pra cada contribuinte (A=completo, B=intermediário, C=simplificado) --
  -- não há regra fixa que infira isso, o contador confirma junto à SEFAZ do estado.
  indicador_perfil text not null default 'A' check (indicador_perfil in ('A', 'B', 'C')),
  -- Registro 0000 campo COD_VER -- sem default: nunca chutar esse número (mesmo motivo de
  -- configuracoes_efd_contribuicoes.cod_versao_leiaute), o contador confirma na Tabela de
  -- Versão do Leiaute (Portal SPED) antes da primeira geração.
  cod_versao_leiaute text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);

comment on table configuracoes_efd_icms_ipi is 'Dados cadastrais/fiscais exigidos pelo arquivo EFD ICMS/IPI (SPED Fiscal) que não existem em nenhuma outra tabela -- ver GerarEfdIcmsIpiUseCase.';

alter table configuracoes_efd_icms_ipi enable row level security;
create policy configuracoes_efd_icms_ipi_deny on configuracoes_efd_icms_ipi for all using (false) with check (false);
