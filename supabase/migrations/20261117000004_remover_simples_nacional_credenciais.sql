-- Reverte 20261117000002/20261117000003 -- transmissão automatizada via extensão Chrome
-- (login no Portal do Simples Nacional) abandonada em 2026-11-17: site redirecionava pra
-- home em vez do formulário de login de forma não confiável, sem fix viável sem mais
-- investigação. Decisão: focar na transmissão via SERPRO (já funciona), não nessa via.

drop table if exists simples_nacional_credenciais;

delete from papel_permissoes where permissao_id in (
  select id from permissoes where recurso = 'simples_nacional_credencial'
);
delete from permissoes where recurso = 'simples_nacional_credencial';
