-- Fase 2+3 do Agente de Comprovantes: comprovante pode chegar por upload direto na tela
-- (não só via Telegram) -- comprovantes_recebidos (Fase 1, 20261227000001) assumia sempre
-- um chat do Telegram. Ajuste aditivo, sem quebrar as linhas que já existirem.

alter table comprovantes_recebidos
  alter column telegram_chat_id drop not null,
  alter column telegram_message_id drop not null;

alter table comprovantes_recebidos
  add column canal text not null default 'telegram' check (canal in ('telegram', 'upload')),
  add column enviado_por uuid references usuarios(id),
  -- true = categoria sugerida pela LLM bateu num mapeamento real (mapeamentos_categoria_conta);
  -- false = caiu no fallback "despesas_a_classificar" -- tela de revisão usa isso pra avisar
  -- "sem mapeamento, escolha a conta aqui" (e opcionalmente gravar o mapeamento novo).
  add column categoria_mapeada boolean not null default false;

comment on column comprovantes_recebidos.canal is 'telegram = veio do bot; upload = mandado direto pela tela de revisão.';
comment on column comprovantes_recebidos.enviado_por is 'Usuário que fez upload direto -- sempre null quando canal=telegram (ali quem manda é o vínculo do chat, não um usuário logado).';

-- Confirmar/rejeitar via botão inline no Telegram não tem usuário logado (é callback do
-- bot, não requisição autenticada) -- atribui a ação a quem gerou o código de vinculação
-- originalmente (só quem já tinha posse da empresa podia gerar esse código).
alter table telegram_vinculos add column gerado_por uuid references usuarios(id);
comment on column telegram_vinculos.gerado_por is 'Usuário que gerou o código de vinculação -- usado como `confirmado_por`/`criado_por` quando a ação vem do callback do bot (sem sessão humana na requisição).';
