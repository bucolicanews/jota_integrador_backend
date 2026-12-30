-- Cliente (tomador sem login, ver 20260911000006_clientes_e_fornecedores.sql) ganha
-- distinção PF/PJ + dados do sócio administrador quando PJ -- faltava pra contrato
-- "CONTRATANTE" citar quem assina pela pessoa jurídica (pedido explícito do usuário,
-- caso real: cliente CLEIDE SOUZA TELES, CNPJ, sem sócio cadastrado).
alter table clientes
  add column tipo_pessoa text not null default 'juridica' check (tipo_pessoa in ('fisica', 'juridica')),
  add column socio_nome text,
  add column socio_documento text;

-- `empresas` nunca teve endereço -- só fazia sentido pros dados internos (certificado/
-- SERPRO), nunca pra identificar a CONTRATADA num contrato. Mesmas 7 colunas que
-- `clientes` já tem desde sempre (endereco/numero/complemento/bairro/cidade/estado/cep).
alter table empresas
  add column cep text,
  add column endereco text,
  add column numero text,
  add column complemento text,
  add column bairro text,
  add column cidade text,
  add column estado text;

-- Quando a CONTRATADA é a empresa interna_contador, os dados cadastrais de verdade do
-- escritório vivem em `contadores` (ver resolverDadosEmpresaParaTags, contratos/dominio/
-- contrato.ts) -- sem endereço aqui, EMPRESA_ENDERECO nunca resolveria pro caso mais comum
-- (contador contratando o próprio cliente).
alter table contadores
  add column cep text,
  add column endereco text,
  add column numero text,
  add column complemento text,
  add column bairro text,
  add column cidade text,
  add column estado text;
