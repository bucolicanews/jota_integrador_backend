/** Mesmo princípio de validarMargem (Zero Trust, docs/SEGURANCA.md) -- revalidado aqui, não só confiar no frontend escondendo o botão. */
export function validarAtivacaoSemCobranca(planoGratuito: boolean, chamadorEhPlataforma: boolean): void {
  if (!planoGratuito && !chamadorEhPlataforma) {
    throw new Error('Só a plataforma pode ativar sem cobrar um plano pago');
  }
}
