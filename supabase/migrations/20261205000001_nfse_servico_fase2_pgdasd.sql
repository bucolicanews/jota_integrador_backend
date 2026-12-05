-- PGDAS-D Fase 2 (plano 2026-12-05): liga NFS-e (notas_servico) como fonte automática de
-- receita de serviço no apuração-simples, e captura codigo_outro_municipio real (antes
-- sempre null, gap conhecido do plano).

alter table notas_servico add column tipo_retencao_issqn text;
alter table notas_servico add column codigo_local_prestacao text;

comment on column notas_servico.tipo_retencao_issqn is 'DPS/infDPS/valores/trib/tribMun/tpRetISSQN (TSTipoRetISSQN, bruto "1"/"2"/"3") -- "1"=não retido, "2"=retido pelo tomador, "3"=retido pelo intermediário. Nullable -- notas ingeridas antes desta coluna existir não têm esse dado.';
comment on column notas_servico.codigo_local_prestacao is 'DPS/infDPS/serv/locPrest/cLocPrestacao -- código IBGE do município onde o ISS é devido. Comparado com empresas.codigo_municipio no apuração-simples pra decidir se é "outro município".';

alter table receitas_mensais_historico add column codigo_outro_municipio text;

comment on column receitas_mensais_historico.codigo_outro_municipio is 'Código IBGE (7 dígitos) do município onde o ISS é devido -- só relevante quando iss_devido_a_outro_municipio=true. Lançamento manual (sem nota eletrônica pra derivar de cLocPrestacao).';

create or replace function criar_nota_servico(
  p_empresa_id uuid,
  p_chave_acesso text,
  p_situacao text,
  p_numero_nfse text,
  p_data_processamento timestamptz,
  p_data_emissao_dps timestamptz,
  p_direcao text,
  p_emitente_cnpj text,
  p_emitente_cpf text,
  p_emitente_nome text,
  p_tomador_cnpj text,
  p_tomador_cpf text,
  p_tomador_nome text,
  p_descricao_servico text,
  p_codigo_tributacao_nacional text,
  p_valor_liquido numeric,
  p_valor_issqn numeric,
  p_valor_base_calculo numeric,
  p_xml_storage_ref text,
  p_xml_bruto jsonb,
  p_tipo_retencao_issqn text default null,
  p_codigo_local_prestacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nota_id uuid;
begin
  insert into notas_servico (
    empresa_id, chave_acesso, situacao, numero_nfse, data_processamento, data_emissao_dps,
    direcao, emitente_cnpj, emitente_cpf, emitente_nome, tomador_cnpj, tomador_cpf, tomador_nome,
    descricao_servico, codigo_tributacao_nacional, valor_liquido, valor_issqn, valor_base_calculo,
    tipo_retencao_issqn, codigo_local_prestacao, xml_storage_ref, xml_bruto
  ) values (
    p_empresa_id, p_chave_acesso, p_situacao, p_numero_nfse, p_data_processamento, p_data_emissao_dps,
    p_direcao::direcao_nota_fiscal, p_emitente_cnpj, p_emitente_cpf, p_emitente_nome, p_tomador_cnpj, p_tomador_cpf, p_tomador_nome,
    p_descricao_servico, p_codigo_tributacao_nacional, p_valor_liquido, p_valor_issqn, p_valor_base_calculo,
    p_tipo_retencao_issqn, p_codigo_local_prestacao, p_xml_storage_ref, p_xml_bruto
  )
  returning id into v_nota_id;

  return v_nota_id;
end;
$$;

comment on function criar_nota_servico(uuid, text, text, text, timestamptz, timestamptz, text, text, text, text, text, text, text, text, text, numeric, numeric, numeric, text, jsonb, text, text) is 'Única forma de criar uma NFS-e capturada. tipo_retencao_issqn/codigo_local_prestacao (Fase 2 PGDAS-D) nullable, default null -- nota antiga sem esse dado continua válida.';
