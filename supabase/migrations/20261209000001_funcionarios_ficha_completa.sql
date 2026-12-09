-- Ficha completa do funcionário: escala/carga horária/folgas (fonte única pra folha e pro
-- fallback de ponto_configuracao_funcionario), campos cadastrais do eSocial (CBO, grau de
-- instrução, nacionalidade, raça/cor, CTPS, endereço -- mesma cautela de categoria_esocial:
-- catálogo oficial fora de escopo validar agora, fica texto livre) e as duas tabelas de apoio
-- que faltavam: rubricas fixas recorrentes por funcionário (comissão %/gratificação, que
-- entram automático no fechamento mensal) e documentos anexos (conteúdo sempre cifrado antes
-- de subir pro R2 -- ver CofreCriptografiaService -- nunca em texto puro no storage).

alter table funcionarios
  add column carga_horaria_semanal numeric(5,2),
  add column tipo_escala text check (tipo_escala in ('6x1', '5x2', '12x36', 'outra')),
  add column dias_folga_fixos text[],
  add column cbo text,
  add column grau_instrucao text,
  add column nacionalidade text,
  add column raca_cor text,
  add column ctps_numero text,
  add column ctps_serie text,
  add column ctps_uf text,
  add column tipo_admissao text,
  add column endereco_cep text,
  add column endereco_logradouro text,
  add column endereco_numero text,
  add column endereco_complemento text,
  add column endereco_bairro text,
  add column endereco_municipio_codigo_ibge text,
  add column endereco_uf text;

comment on column funcionarios.cbo is 'Código da ocupação no eSocial (CBO) -- catálogo completo fora de escopo validar agora, fica texto livre, igual categoria_esocial.';
comment on column funcionarios.grau_instrucao is 'Código do grau de instrução no eSocial (tabela 15) -- texto livre, não validado contra catálogo oficial ainda.';
comment on column funcionarios.nacionalidade is 'Código do país no eSocial (tabela 10) -- texto livre, não validado contra catálogo oficial ainda.';
comment on column funcionarios.raca_cor is 'Código de raça/cor no eSocial -- texto livre, não validado contra catálogo oficial ainda.';
comment on column funcionarios.dias_folga_fixos is 'Mesmos valores de domingo..sabado usados em ponto_configuracao_funcionario.dias_folga_fixos -- funcionarios é a fonte única, ponto cai pra aqui quando não tem override próprio.';

create table funcionario_rubricas_fixas (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references funcionarios(id),
  rubrica_id uuid not null references rubricas_folha(id),
  valor numeric(12,2),
  percentual numeric(5,2),
  ativo boolean not null default true,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (funcionario_id, rubrica_id),
  check ((valor is null) <> (percentual is null))
);

create trigger trg_funcionario_rubricas_fixas_atualizado_em before update on funcionario_rubricas_fixas
  for each row execute function set_atualizado_em();

create index idx_funcionario_rubricas_fixas_funcionario on funcionario_rubricas_fixas(funcionario_id);

comment on table funcionario_rubricas_fixas is 'Comissão %/gratificação fixa recorrente do funcionário, ligada ao catálogo rubricas_folha -- entra automático em CalcularFolhaMensalUseCase todo fechamento, sem precisar lançar valor manual todo mês. valor OU percentual (nunca os dois), percentual incide sobre o salário base.';

alter table funcionario_rubricas_fixas enable row level security;

create policy funcionario_rubricas_fixas_select on funcionario_rubricas_fixas for select to authenticated
  using (exists (select 1 from funcionarios f where f.id = funcionario_id and pode_acessar_empresa(f.empresa_id)));
create policy funcionario_rubricas_fixas_insert on funcionario_rubricas_fixas for insert to authenticated with check (eh_plataforma());
create policy funcionario_rubricas_fixas_update on funcionario_rubricas_fixas for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy funcionario_rubricas_fixas_delete on funcionario_rubricas_fixas for delete to authenticated using (false); -- nunca hard delete, usar ativo=false

create table funcionario_documentos (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references funcionarios(id),
  tipo text not null check (tipo in ('ctps', 'rg', 'cpf', 'comprovante_residencia', 'contrato', 'outro')),
  nome_arquivo text not null,
  r2_key text not null,
  tamanho_bytes bigint,
  ativo boolean not null default true,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now()
);

create index idx_funcionario_documentos_funcionario on funcionario_documentos(funcionario_id);

comment on table funcionario_documentos is 'Metadado dos documentos anexados à ficha (CTPS/RG/comprovantes). r2_key aponta pro objeto no bucket -- conteúdo sempre cifrado (AES-256-GCM via CofreCriptografiaService) antes do upload, nunca em texto puro no R2. Delete sempre soft (ativo=false), objeto no bucket não é expurgado nesta fase.';

alter table funcionario_documentos enable row level security;

create policy funcionario_documentos_select on funcionario_documentos for select to authenticated
  using (exists (select 1 from funcionarios f where f.id = funcionario_id and pode_acessar_empresa(f.empresa_id)));
create policy funcionario_documentos_insert on funcionario_documentos for insert to authenticated with check (eh_plataforma());
create policy funcionario_documentos_update on funcionario_documentos for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy funcionario_documentos_delete on funcionario_documentos for delete to authenticated using (false); -- nunca hard delete, usar ativo=false
