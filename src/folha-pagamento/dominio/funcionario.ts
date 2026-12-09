/** Dígito verificador de CPF -- algoritmo oficial da Receita Federal. Cópia própria do módulo (mesmo padrão de clientes/contadores/fornecedores -- cada módulo mantém a própria, nunca importa de outro). */
export function validarCpf(cpf: string): boolean {
  const digitos = cpf.replace(/\D/g, '');

  if (digitos.length !== 11) {
    return false;
  }
  if (/^(\d)\1{10}$/.test(digitos)) {
    return false;
  }

  const calcularDigitoVerificador = (base: string, pesoInicial: number): number => {
    const soma = base.split('').reduce((acumulado, digito, indice) => acumulado + Number(digito) * (pesoInicial - indice), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const base = digitos.slice(0, 9);
  const primeiroDigito = calcularDigitoVerificador(base, 10);
  const segundoDigito = calcularDigitoVerificador(base + primeiroDigito, 11);

  return digitos === `${base}${primeiroDigito}${segundoDigito}`;
}
