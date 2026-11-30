-- Login real do Portal do Simples Nacional (https://www8.receita.fazenda.gov.br/SimplesNacional/
-- Servicos/Grupo.aspx?grp=t&area=1, inspecionado em 2026-11-17 -- campos reais: CNPJ, CPF,
-- Código de Acesso, botão "Acessar") exige CPF do responsável, não só o código de acesso.
-- CPF é PII (feedback_criptografia_pii_padrao) -- mesmo cofre AES-256-GCM do código de acesso.

alter table simples_nacional_credenciais add column cpf_responsavel_cifrado text;

comment on column simples_nacional_credenciais.cpf_responsavel_cifrado is 'CPF do responsável legal/procurador usado pra logar no Portal do Simples Nacional -- cifrado, nunca devolvido por nenhum endpoint de leitura normal (só pelo endpoint de handoff pra extensão, ver SIMPLES-NACIONAL-EXTENSAO.md).';
