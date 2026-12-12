-- Senhas de portais externos que a própria empresa/contador usa pra logar fora da
-- plataforma (prefeitura, SERPRO, Simples, Sisgat/Bombeiro) -- sempre cifradas em repouso
-- (AES-256-GCM, CofreCriptografiaService), nunca em texto puro. Diferente do certificado
-- digital (cofre dedicado, Modo B): aqui o usuário precisa ler a senha de volta pra usar
-- no portal de terceiros, por isso fica decifrável pelo dono/contador (não write-only).

alter table empresas
  add column senha_certificado_cifrada text,
  add column senha_gov_cifrada text,
  add column senha_prefeitura_ananindeua_cifrada text,
  add column senha_prefeitura_belem_cifrada text,
  add column senha_serpro_cifrada text,
  add column senha_simples_cifrada text,
  add column senha_sisgat_bombeiro_cifrada text;

comment on column empresas.senha_certificado_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_gov_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_prefeitura_ananindeua_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_prefeitura_belem_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_serpro_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_simples_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
comment on column empresas.senha_sisgat_bombeiro_cifrada is 'Envelope AES-256-GCM (iv+tag+ciphertext, base64) -- nunca ler/gravar sem CofreCriptografiaService.';
