-- "Promover a empresa" (Clientes.tsx) e "Virar cliente" (ContabilEmpresas/ContabilAdminEmpresas)
-- só copiavam dados, sem gravar nenhum vínculo entre o Cliente e a Empresa resultante --
-- impossível saber depois "esse cliente é a mesma empresa que X" sem comparar CNPJ na mão.
-- FK explícita (não casa por CNPJ em runtime -- quebraria se o CNPJ fosse corrigido depois).
alter table clientes
  add column empresa_vinculada_id uuid references empresas(id);

comment on column clientes.empresa_vinculada_id is 'Empresa-tenant com a mesma identidade deste cliente (gravado por "Promover a empresa" e "Virar cliente") -- null quando o cliente nunca teve/virou um tenant de verdade.';

-- Contrato de prestação de serviço pode embutir o valor do plano/assinatura SERPRO da
-- empresa vinculada na própria parcela, virando uma cobrança única (em vez de duas fontes
-- de pagamento separadas) -- só faz sentido quando o cliente tem empresa_vinculada_id.
alter table contratos_gerados
  add column incluir_valor_plano boolean not null default false;

-- Opt-in por contrato: se ligado, o cron de inadimplência (contratos-inadimplencia.cron.ts)
-- avisa e depois bloqueia a empresa vinculada quando a cobrança ficar em atraso.
alter table contratos_gerados
  add column cobranca_bloqueio_automatico boolean not null default false;

-- Idempotência do aviso -- nunca manda de novo enquanto já tiver mandado uma vez pra essa
-- pendência; null até o primeiro aviso disparar.
alter table contratos_gerados
  add column aviso_inadimplencia_enviado_em timestamptz;

comment on column contratos_gerados.incluir_valor_plano is 'Parcela do contrato já inclui o valor do plano da empresa vinculada ao cliente -- cobrança única, sem checar assinatura separada no cron de inadimplência.';
comment on column contratos_gerados.cobranca_bloqueio_automatico is 'Opt-in: cron de inadimplência avisa e bloqueia a empresa vinculada ao cliente deste contrato se a cobrança ficar em atraso.';
comment on column contratos_gerados.aviso_inadimplencia_enviado_em is 'Quando o aviso de atraso foi disparado pela última vez -- null = nunca avisado (ou já pago/renegociado desde o último aviso).';
