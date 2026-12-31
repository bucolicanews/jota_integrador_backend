-- Link de pagamento de parcela deixa de nascer com o método já escolhido -- cliente
-- final escolhe PIX ou cartão numa página pública própria (/pagar/:token), igual o
-- fluxo já existente de assinatura de contrato (token_assinatura). Antes disso, o
-- método vinha fixo desde a criação (admin escolhia por ele), e o "link" que se
-- compartilhava era literalmente o código PIX "copia e cola" (confuso pro cliente,
-- parecia URL e não era).
create extension if not exists "pgcrypto" with schema extensions;

alter table links_pagamento_parcela
  alter column metodo drop not null,
  add column token_pagamento text not null unique default encode(extensions.gen_random_bytes(24), 'hex');

create index idx_links_pagamento_parcela_token on links_pagamento_parcela(token_pagamento);

comment on column links_pagamento_parcela.token_pagamento is 'Único, opaco, usado na URL pública de pagamento (/pagar/:token) -- nunca expor o id (uuid) do link ali.';
comment on column links_pagamento_parcela.metodo is 'Null até o cliente escolher na página pública de pagamento (EfetivarPagamentoLinkPublicoUseCase) -- diferente de antes, onde era decidido já na criação do link.';
