-- Modelos de quadro de tarefas: templates GLOBAIS (sem empresa_id) que o SUPER_ADMIN
-- cadastra uma vez e qualquer dono de quadro (CONTADOR_DONO/EMPRESARIO_DONO/SUPER_ADMIN)
-- reaproveita ao criar um quadro novo -- CriarQuadroUseCase copia as colunas do modelo
-- escolhido em vez do seed fixo COLUNAS_PADRAO quando `modeloId` é informado.
--
-- Leitura liberada a qualquer autenticado (precisa aparecer no dropdown "usar modelo"
-- de quem cria o quadro); escrita (criar/editar/excluir modelo) restrita a `eh_plataforma()`,
-- RLS é rede de segurança -- a autoridade real (só SUPER_ADMIN) é checada na Application
-- layer via @Papeis, mesmo padrão de TabelasTributariasAdminController.

create table modelos_quadro_tarefas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table modelos_colunas_tarefas (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references modelos_quadro_tarefas(id) on delete cascade,
  nome text not null,
  ordem int not null,
  eh_final boolean not null default false
);

create index idx_modelos_colunas_tarefas_modelo on modelos_colunas_tarefas(modelo_id);

alter table modelos_quadro_tarefas enable row level security;
alter table modelos_colunas_tarefas enable row level security;

create policy modelos_quadro_tarefas_select on modelos_quadro_tarefas for select to authenticated using (true);
create policy modelos_quadro_tarefas_insert on modelos_quadro_tarefas for insert to authenticated with check (eh_plataforma());
create policy modelos_quadro_tarefas_update on modelos_quadro_tarefas for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy modelos_quadro_tarefas_delete on modelos_quadro_tarefas for delete to authenticated using (eh_plataforma());

create policy modelos_colunas_tarefas_select on modelos_colunas_tarefas for select to authenticated using (true);
create policy modelos_colunas_tarefas_insert on modelos_colunas_tarefas for insert to authenticated with check (eh_plataforma());
create policy modelos_colunas_tarefas_update on modelos_colunas_tarefas for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy modelos_colunas_tarefas_delete on modelos_colunas_tarefas for delete to authenticated using (eh_plataforma());

-- Seed: os 3 primeiros modelos (Belém/PA, pedido do usuário 2026-12-24) -- 1 coluna por
-- etapa do fluxo detalhado, última etapa de cada um marcada eh_final.
do $$
declare
  v_modelo_id uuid;
  v_etapas text[];
  v_ordem int;
begin
  -- Corpo de Bombeiros (CBMPA) -- AVCB/licenciamento simplificado
  insert into modelos_quadro_tarefas (nome) values ('Corpo de Bombeiros (CBMPA)') returning id into v_modelo_id;
  v_etapas := array[
    'Aguardando início',
    'Solicitar documentação ao cliente',
    'Aguardando documentação do cliente',
    'Conferência da documentação',
    'Consultar engenheiro responsável',
    'Contratar / definir responsável técnico',
    'Levantamento técnico do imóvel',
    'Elaboração do projeto de prevenção contra incêndio',
    'Revisão do projeto',
    'Recolhimento da taxa',
    'Protocolar projeto no Corpo de Bombeiros',
    'Aguardando análise técnica',
    'Projeto aprovado',
    'Projeto com exigências / correções',
    'Adequações necessárias no estabelecimento',
    'Instalação dos equipamentos de segurança',
    'Solicitar vistoria',
    'Vistoria agendada',
    'Vistoria realizada',
    'Aguardando aprovação',
    'Licença emitida (AVCB / documento aplicável)',
    'Conferir validade e documento',
    'Entregar licença ao cliente',
    'Processo concluído'
  ];
  for v_ordem in 1..array_length(v_etapas, 1) loop
    insert into modelos_colunas_tarefas (modelo_id, nome, ordem, eh_final)
    values (v_modelo_id, v_etapas[v_ordem], v_ordem - 1, v_ordem = array_length(v_etapas, 1));
  end loop;

  -- Fluxo padrão de licenças municipais (Alvará/TLPL, Sanitária, Ambiental e demais -- Prefeitura de Belém)
  insert into modelos_quadro_tarefas (nome) values ('Licenças municipais (Prefeitura de Belém)') returning id into v_modelo_id;
  v_etapas := array[
    'Aguardando início',
    'Solicitar documentação ao cliente',
    'Aguardando documentação',
    'Documentação recebida',
    'Conferência documental',
    'Verificar exigências da atividade',
    'Consultar responsável técnico',
    'Solicitar elaboração de projeto / laudo (se necessário)',
    'Projeto / laudo em elaboração',
    'Projeto / laudo concluído',
    'Calcular taxas',
    'Enviar taxas ao cliente',
    'Aguardando pagamento',
    'Taxas pagas',
    'Protocolar solicitação',
    'Aguardando análise do órgão',
    'Em análise',
    'Exigência / pendência do órgão',
    'Solicitar correções ao cliente / profissional',
    'Documentação complementar enviada',
    'Aguardando vistoria',
    'Vistoria agendada',
    'Vistoria realizada',
    'Aguardando deferimento',
    'Licença aprovada',
    'Licença emitida',
    'Conferência da licença',
    'Entregar documento ao cliente',
    'Processo concluído'
  ];
  for v_ordem in 1..array_length(v_etapas, 1) loop
    insert into modelos_colunas_tarefas (modelo_id, nome, ordem, eh_final)
    values (v_modelo_id, v_etapas[v_ordem], v_ordem - 1, v_ordem = array_length(v_etapas, 1));
  end loop;

  -- Alvará DPA (Diretoria de Polícia Administrativa -- Polícia Civil do Pará)
  insert into modelos_quadro_tarefas (nome) values ('Alvará DPA (Polícia Civil do Pará)') returning id into v_modelo_id;
  v_etapas := array[
    'Aguardando início',
    'Solicitar documentação ao cliente',
    'Aguardando documentação',
    'Conferência documental',
    'Verificar enquadramento da atividade',
    'Consultar exigências da DPA',
    'Preparar requerimento',
    'Reunir documentos complementares',
    'Solicitar pagamento de taxa (se aplicável)',
    'Aguardando pagamento',
    'Protocolar solicitação na DPA',
    'Aguardando análise',
    'Em análise pela DPA',
    'Exigência / documentação complementar',
    'Regularizar pendências',
    'Aguardando vistoria (se aplicável)',
    'Vistoria realizada',
    'Aguardando deferimento',
    'Alvará DPA emitido',
    'Conferência do documento',
    'Entregar alvará ao cliente',
    'Processo concluído'
  ];
  for v_ordem in 1..array_length(v_etapas, 1) loop
    insert into modelos_colunas_tarefas (modelo_id, nome, ordem, eh_final)
    values (v_modelo_id, v_etapas[v_ordem], v_ordem - 1, v_ordem = array_length(v_etapas, 1));
  end loop;
end $$;
