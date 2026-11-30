import { XMLParser } from 'fast-xml-parser';
import { parseXmlNfse } from './parser-xml-nfse';

/** Mesmo motivo de parser-xml-nfse.ts: parseTagValue/parseAttributeValue desligados pra não destruir código com zero à esquerda. */
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

/** Forma comum entre os dois layouts reais de NFS-e emitida fora do sistema (usado pela
 * importação em lote, ver PreVisualizarImportacaoLoteNfseUseCase/ConfirmarImportacaoLoteNfseUseCase):
 * ABRASF (prefeituras que ainda não migraram pro ADN -- ex: Belém/PA) e Nacional/ADN. */
export interface NotaFiscalExternaExtraida {
  numeroNfse: string;
  /** ABRASF: CodigoVerificacao (não tem "chave de acesso" nesse layout). ADN: chaveAcesso (infNFSe/@Id). */
  codigoOuChaveAcesso: string;
  /** yyyy-mm-dd, sempre primeiro dia do mês -- compara com dataCompetencia do rascunho (date). */
  competencia: string;
  valorServico: number;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
}

function primeiroDiaDoMes(dataIso: string): string {
  const [ano, mes] = dataIso.split('-');
  return `${ano}-${mes}-01`;
}

function paraNumero(valor: unknown): number {
  if (valor === undefined || valor === null || valor === '') return 0;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function parseListaAbrasf(raiz: any): NotaFiscalExternaExtraida[] {
  const nfseBruto = raiz.ListaNotaFiscal.Nfse;
  const lista = Array.isArray(nfseBruto) ? nfseBruto : [nfseBruto];

  return lista.map((item: any): NotaFiscalExternaExtraida => {
    const inf = item.InfNfse ?? {};
    const valores = inf.Servico?.Valores ?? {};
    const tomador = inf.TomadorServico ?? {};
    const cpfCnpj = tomador.IdentificacaoTomador?.CpfCnpj ?? {};
    const competenciaBruta = inf.Competencia ?? inf.DataEmissao ?? '';

    return {
      numeroNfse: String(inf.Numero ?? ''),
      codigoOuChaveAcesso: String(inf.CodigoVerificacao ?? ''),
      competencia: competenciaBruta ? primeiroDiaDoMes(String(competenciaBruta).slice(0, 10)) : '',
      valorServico: valores.ValorLiquidoNfse !== undefined ? paraNumero(valores.ValorLiquidoNfse) : paraNumero(valores.ValorServicos),
      tomadorCnpj: cpfCnpj.Cnpj ?? null,
      tomadorCpf: cpfCnpj.Cpf ?? null,
      tomadorNome: tomador.RazaoSocial ?? null,
    };
  });
}

function parseAdn(xmlBruto: string): NotaFiscalExternaExtraida[] {
  const nota = parseXmlNfse(xmlBruto);
  return [
    {
      numeroNfse: nota.numeroNfse,
      codigoOuChaveAcesso: nota.chaveAcesso,
      competencia: nota.dataEmissaoDps ? primeiroDiaDoMes(nota.dataEmissaoDps.slice(0, 10)) : '',
      valorServico: nota.valorLiquido,
      tomadorCnpj: nota.tomadorCnpj,
      tomadorCpf: nota.tomadorCpf,
      tomadorNome: nota.tomadorNome,
    },
  ];
}

/** Importação em lote aceita os dois layouts reais de NFS-e emitida fora do sistema: ABRASF
 * (`ListaNotaFiscal > Nfse > InfNfse`, várias notas por arquivo -- jeito que o contador exporta
 * do portal da prefeitura hoje) e Nacional/ADN (`NFSe/infNFSe`, 1 nota por arquivo -- formato
 * que o próprio módulo de emissão usa, reconhecido pra quando a prefeitura migrar). */
export function parseNotasFiscaisExternas(xmlBruto: string): NotaFiscalExternaExtraida[] {
  const raiz = parser.parse(xmlBruto);

  if (raiz.ListaNotaFiscal?.Nfse) {
    return parseListaAbrasf(raiz);
  }
  if (raiz.NFSe?.infNFSe) {
    return parseAdn(xmlBruto);
  }

  throw new Error('XML não reconhecido -- esperava ListaNotaFiscal (ABRASF) ou NFSe/infNFSe (Nacional/ADN)');
}
