-- Fase 1 (emissão em 2 passos): com o rascunho sendo criado ANTES de qualquer transmissão,
-- o vínculo de substituição não pode mais ser gravado na hora da criação (nfse_substituta_id
-- na nota ANTIGA, feito em `marcarCanceladaOuSubstituida`) -- o ADN só substitui de fato
-- quando a nota NOVA é efetivamente transmitida com sucesso. Esta coluna guarda, na nota
-- NOVA (ainda rascunho), qual nota antiga ela pretende substituir -- TransmitirNfseUseCase
-- consulta esta coluna pra decidir se marca a antiga como 'substituida' no sucesso.

alter table notas_fiscais_emitidas
  add column substitui_nfse_emitida_id uuid references notas_fiscais_emitidas(id);
