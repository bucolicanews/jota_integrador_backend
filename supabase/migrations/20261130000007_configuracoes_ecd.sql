-- Dados exigidos pelo arquivo ECD (Escrituração Contábil Digital, SPED Contábil) que
-- nenhuma EFD anterior precisou -- NIRE, natureza jurídica, porte, datas de abertura/
-- encerramento do exercício social. Mesmo padrão de configuracoes_efd_contribuicoes
-- (config dedicada, não incha a tabela empresas).
create table configuracoes_ecd (
  empresa_id uuid primary key references empresas(id),
  uf text,
  inscricao_estadual text,
  -- NIRE (Número de Identificação do Registro de Empresas, Junta Comercial) -- null quando a
  -- empresa não tem registro na junta (ex: sociedade simples/profissional).
  nire text,
  -- Código RFB de natureza jurídica (ex: "206-2" sociedade empresária limitada) -- texto livre
  -- nesta versão, sem tabela de validação.
  natureza_juridica text,
  -- 0000.IND_GRANDE_PORTE -- Lei 11.638 (ativo total > R$240mi OU receita bruta anual >
  -- R$300mi) -- default 'N', praticamente sempre o caso da carteira desta plataforma.
  indicador_grande_porte text not null default 'N' check (indicador_grande_porte in ('S', 'N')),
  data_abertura date,
  -- MM-DD -- default 31/12 cobre o caso comum de exercício social = ano-calendário.
  data_encerramento_exercicio_social text not null default '12-31',
  -- 0000.TIP_ECD -- só "completa" implementada nesta versão (Bloco J sempre com Balanço+DRE).
  tipo_escrituracao text not null default 'completa' check (tipo_escrituracao in ('completa', 'sem_demonstracoes', 'com_recibo')),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);

comment on table configuracoes_ecd is 'Dados cadastrais/fiscais exigidos pelo arquivo ECD que não existem em nenhuma outra tabela -- ver GerarEcdUseCase.';

alter table configuracoes_ecd enable row level security;
create policy configuracoes_ecd_deny on configuracoes_ecd for all using (false) with check (false);
