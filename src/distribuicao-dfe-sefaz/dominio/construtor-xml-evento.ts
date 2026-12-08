export type TpEventoManifestacao = '210200' | '210210' | '210220' | '210240';

/** descEvento oficial por tpEvento -- só 210210 é disparado nesta fase (EnviarManifestacaoUseCase), os outros ficam prontos pra uso futuro sem mudar a forma desta função. */
const DESC_EVENTO: Record<TpEventoManifestacao, string> = {
  '210200': 'Confirmacao da Operacao',
  '210210': 'Ciencia da Operacao',
  '210220': 'Desconhecimento da Operacao',
  '210240': 'Operacao nao Realizada',
};

export interface DadosEventoManifestacao {
  /** CNPJ do destinatário (empresa cliente) que está manifestando -- sem pontuação. */
  cnpj: string;
  chaveNFe: string;
  tpAmb: '1' | '2';
  tpEvento: TpEventoManifestacao;
  nSeqEvento?: number;
  dhEvento?: Date;
  /** Obrigatório só pra 210240 (Operação não Realizada). */
  justificativa?: string;
}

export interface XmlEventoConstruido {
  xml: string;
  idInfEvento: string;
}

function escaparXml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Id = "ID" + tpEvento(6) + chNFe(44) + nSeqEvento(2, zero-padded) = 54 caracteres, exigido pela spec do NFeRecepcaoEvento4. */
export function construirIdInfEvento(tpEvento: string, chaveNFe: string, nSeqEvento: number): string {
  return `ID${tpEvento}${chaveNFe}${String(nSeqEvento).padStart(2, '0')}`;
}

/** Brasil não observa horário de verão desde 2019 -- offset -03:00 fixo, sem lib de timezone. */
function formatarDataHoraBrasilia(data: Date): string {
  const comOffset = new Date(data.getTime() - 3 * 60 * 60 * 1000);
  return `${comOffset.toISOString().slice(0, 19)}-03:00`;
}

/**
 * Monta o envEvento/infEvento SEM assinatura -- quem assina é
 * AssinadorXmlDsigEnvelopedService (RSA_SHA1, ver EnviarManifestacaoUseCase), nunca esta
 * função. cOrgao=91 fixo (Ambiente Nacional), verEvento=1.00 fixo.
 */
export function construirXmlEnvEvento(dados: DadosEventoManifestacao): XmlEventoConstruido {
  const nSeqEvento = dados.nSeqEvento ?? 1;
  const dhEvento = dados.dhEvento ?? new Date();
  const idInfEvento = construirIdInfEvento(dados.tpEvento, dados.chaveNFe, nSeqEvento);
  const descEvento = DESC_EVENTO[dados.tpEvento];

  if (dados.tpEvento === '210240' && !dados.justificativa) {
    throw new Error('Evento 210240 (Operação não Realizada) exige justificativa em <xJust>');
  }
  const xJust = dados.tpEvento === '210240' ? `<xJust>${escaparXml(dados.justificativa!)}</xJust>` : '';

  const xml =
    '<envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">' +
    '<idLote>1</idLote>' +
    '<evento versao="1.00">' +
    `<infEvento Id="${idInfEvento}">` +
    '<cOrgao>91</cOrgao>' +
    `<tpAmb>${dados.tpAmb}</tpAmb>` +
    `<CNPJ>${dados.cnpj}</CNPJ>` +
    `<chNFe>${dados.chaveNFe}</chNFe>` +
    `<dhEvento>${formatarDataHoraBrasilia(dhEvento)}</dhEvento>` +
    `<tpEvento>${dados.tpEvento}</tpEvento>` +
    `<nSeqEvento>${nSeqEvento}</nSeqEvento>` +
    '<verEvento>1.00</verEvento>' +
    '<detEvento versao="1.00">' +
    `<descEvento>${descEvento}</descEvento>` +
    xJust +
    '</detEvento>' +
    '</infEvento>' +
    '</evento>' +
    '</envEvento>';

  return { xml, idInfEvento };
}
