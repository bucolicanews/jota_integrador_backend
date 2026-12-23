import { validarCpf } from '../../contadores/dominio/contador';

export type ModoAcessoSerpro = 'procuracao' | 'certificado_proprio';
export type StatusEmpresa = 'ativo' | 'inativo';

// cliente = empresa-cliente de verdade (padrão). interna_contador/interna_plataforma =
// contabilidade do próprio contador/da própria Jota (Fase de licenciamento de módulos) --
// nunca aparecem em carteira/marketplace, sempre liberadas do módulo de licenciamento.
export type TipoEmpresa = 'cliente' | 'interna_contador' | 'interna_plataforma';

// fisica só é permitido quando tipo='interna_contador' (contador autônomo que atua com
// CPF+CRC, sem CNPJ -- empresa-cliente de verdade é sempre jurídica, precisa de CNPJ
// pra consulta SERPRO). Regra também reforçada por CHECK no banco (ver migration
// 20261103000003_empresa_pessoa_fisica.sql).
export type TipoPessoaEmpresa = 'fisica' | 'juridica';

// Nomenclatura de regime tributário alinhada com os serviços do SERPRO/Integra Contador
// (MEI tem serviços próprios -- CCMEI/PGMEI -- separados do Simples Nacional "regular" --
// PGDAS-D/DEFIS -- por isso não é só um sub-caso do mesmo valor).
export type RegimeTributario = 'simples_nacional' | 'mei' | 'lucro_presumido' | 'lucro_real' | 'lucro_arbitrado';
export const REGIMES_TRIBUTARIOS: RegimeTributario[] = [
  'simples_nacional',
  'mei',
  'lucro_presumido',
  'lucro_real',
  'lucro_arbitrado',
];

// DPS/infDPS/prest/regTrib/regEspTrib -- catálogo oficial confirmado no XSD
// (tiposComplexos_v1.01.xsd/TCRegTrib, gov.br/nfse). Default '0' (Nenhum) pra empresa que
// nunca cadastrou nada diferente -- obrigatório transmitir, mas a grande maioria das
// empresas-cliente não se encaixa em nenhum regime especial de verdade.
export type RegimeEspecialTributacao = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '9';
export const REGIMES_ESPECIAIS_TRIBUTACAO: RegimeEspecialTributacao[] = ['0', '1', '2', '3', '4', '5', '6', '9'];

// DPS/infDPS/prest/regTrib/regApTribSN -- só faz sentido quando regimeTributario=
// 'simples_nacional' E a empresa ultrapassou sublimite/limite do Simples (minoria dos
// casos) -- por isso fica null na maioria das empresas, mesmo as optantes.
export type RegimeApuracaoSimplesNacional = '1' | '2' | '3';
export const REGIMES_APURACAO_SIMPLES_NACIONAL: RegimeApuracaoSimplesNacional[] = ['1', '2', '3'];

// "Simples Híbrido" NÃO é um regime novo -- é uma eleição de empresa que já é
// regimeTributario='simples_nacional' continuar normal pro DAS/anexos, mas apurar CBS/IBS
// separadamente (débito das vendas menos crédito das compras, não-cumulativo), igual lucro
// presumido -- em vez de deixar CBS/IBS embutidos no DAS unificado (regra geral do Simples).
// Por isso é o campo booleano `apuracaoIbsCbsHibrida` (ver Empresa), não um 6º valor aqui:
// assim nenhuma das 9+ checagens existentes de "regime !== simples_nacional" no módulo
// DAS/CCMEI precisa mudar.

/**
 * Validação de CNPJ (dígitos verificadores, algoritmo oficial da Receita Federal) --
 * regra de negócio pura, sem depender de banco/framework. Nunca confiar em CNPJ vindo
 * do frontend sem essa checagem (Zero Trust, docs/SEGURANCA.md).
 */
export function validarCnpj(cnpj: string): boolean {
  const digitos = cnpj.replace(/\D/g, '');

  if (digitos.length !== 14) {
    return false;
  }
  if (/^(\d)\1{13}$/.test(digitos)) {
    return false; // todos os dígitos iguais -- nunca um CNPJ válido, embora passe no checksum
  }

  const calcularDigitoVerificador = (base: string, pesos: number[]): number => {
    const soma = base
      .split('')
      .reduce((acumulado, digito, indice) => acumulado + Number(digito) * pesos[indice], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const pesosPrimeiroDigito = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesosSegundoDigito = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const base = digitos.slice(0, 12);
  const primeiroDigito = calcularDigitoVerificador(base, pesosPrimeiroDigito);
  const segundoDigito = calcularDigitoVerificador(base + primeiroDigito, pesosSegundoDigito);

  return digitos === `${base}${primeiroDigito}${segundoDigito}`;
}

/**
 * `empresas.cnpj` guarda CPF quando tipoPessoa='fisica' (contador autônomo, sem CNPJ) --
 * mesma coluna, dígito verificador trocado conforme o tipo. `validarCpf` importado de
 * contador.ts em vez de duplicado (mesmo algoritmo, já usado lá pra `contadores.cnpj_cpf`).
 */
export function validarDocumentoEmpresa(documento: string, tipoPessoa: TipoPessoaEmpresa): boolean {
  return tipoPessoa === 'fisica' ? validarCpf(documento) : validarCnpj(documento);
}

/** Vínculo mínimo de quem está chamando -- mesmo formato de `UsuarioAutenticado`, sem acoplar Domain a Presentation. */
export interface AtorComVinculo {
  papel: string;
  escopo: 'plataforma' | 'contador' | 'empresa';
  contadorId: string | null;
  empresaId: string | null;
}

/**
 * Regra de posse sobre uma empresa -- antes desta função, cada controller tinha a própria
 * cópia (mesma lógica, ~37 arquivos, confirmado por grep na string de erro). Única fonte de
 * verdade a partir de agora.
 *
 * Simétrico pros 3 escopos: contador tem posse da própria carteira (e da própria
 * `interna_contador`, mesma coluna `contadorId`); empresa tem posse de si mesma; plataforma
 * (ADMIN_FINANCEIRO/ADMIN_SUPORTE, ou papel customizado de escopo plataforma criado por
 * SUPER_ADMIN em /admin/papeis) tem posse da `interna_plataforma` -- a empresa interna da
 * própria Jota, único registro estável desse tipo. Sem essa última linha, só o SUPER_ADMIN
 * literal (não o escopo) via dado algum da própria plataforma.
 */
export function temPosseDaEmpresa(
  ator: AtorComVinculo,
  empresa: { id: string; contadorId: string; tipo: TipoEmpresa },
): boolean {
  if (ator.papel === 'SUPER_ADMIN') return true;
  if (ator.contadorId !== null && ator.contadorId === empresa.contadorId) return true;
  if (ator.empresaId !== null && ator.empresaId === empresa.id) return true;
  if (ator.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma') return true;
  return false;
}
