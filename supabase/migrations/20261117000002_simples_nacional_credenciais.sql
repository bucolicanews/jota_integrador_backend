-- Cofre do "código de acesso" do Portal do Simples Nacional (receita.fazenda.gov.br) por
-- empresa -- primeiro passo da feature "Transmitir site" (preencher automaticamente a
-- declaração no portal oficial, ver ApuracaoTributaria.tsx). Sessão 2026-11-17: só a
-- credencial é persistida aqui; o motor de automação (Playwright, login+preenchimento,
-- sempre parando ANTES de confirmar pra humano revisar) é trabalho futuro -- nunca escrever
-- seletor/fluxo adivinhado contra o site real sem inspecionar a página de verdade primeiro.

create table simples_nacional_credenciais (
  empresa_id uuid primary key references empresas(id),
  -- Envelope opaco de CofreCriptografiaService (AES-256-GCM, mesma chave mestra do cofre de
  -- certificados) -- nunca texto plano, nunca decifrado fora do backend, nunca devolvido por
  -- nenhum endpoint (GET de status só retorna configurado=true/false).
  codigo_acesso_cifrado text not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);

comment on table simples_nacional_credenciais is 'Código de acesso do Portal do Simples Nacional, cifrado -- 1 por empresa. Nunca lido de volta por nenhum endpoint de leitura (só uso interno do backend, ainda sem consumidor real).';

alter table simples_nacional_credenciais enable row level security;
-- Mesmo padrão de das_configuracoes_lancamentos/configuracoes_lancamentos_esocial --
-- escrita/leitura só pelo backend via client admin (service role), nunca direto do frontend.
create policy simples_nacional_credenciais_deny on simples_nacional_credenciais for all using (false) with check (false);

insert into permissoes (recurso, acao) values
  ('simples_nacional_credencial', 'visualizar'), ('simples_nacional_credencial', 'editar')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'simples_nacional_credencial'
on conflict do nothing;
