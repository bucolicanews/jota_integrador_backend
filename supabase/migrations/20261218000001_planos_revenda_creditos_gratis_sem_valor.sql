-- Plano grátis definido pelo admin (planos.gratuito = true) nunca pode ser revendido com
-- valor pelo contador -- antes só validava valor_venda >= preco_plano, deixando passar
-- qualquer valor_venda > 0 quando preco_plano = 0 (bug real: contador cobrou R$2,00/ano
-- num plano grátis, gerando split com receiver de amount zerado rejeitado pela PagBank).
create or replace function valida_margem_plano_revenda_creditos()
returns trigger
language plpgsql
as $$
declare
  v_preco_plano numeric(12, 2);
  v_gratuito boolean;
begin
  select preco, gratuito into v_preco_plano, v_gratuito from planos where id = new.plano_id;
  if v_preco_plano is null then
    raise exception 'Plano informado não existe';
  end if;
  if v_gratuito and new.valor_venda <> 0 then
    raise exception 'Plano grátis definido pelo admin -- o contador não pode cobrar nenhum valor por ele';
  end if;
  if new.valor_venda < v_preco_plano then
    raise exception 'Valor de venda não pode ser menor que o repasse da plataforma (%).', v_preco_plano;
  end if;
  return new;
end;
$$;
