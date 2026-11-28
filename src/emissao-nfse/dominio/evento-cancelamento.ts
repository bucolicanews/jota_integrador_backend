import { XMLBuilder } from 'fast-xml-parser';

const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@_', format: false });

/** Catálogo de `cMotivo` do evento e101101 (cancelamento) -- CONFIRMADO byte a byte contra o XSD oficial (`tiposEventos_v1.01.xsd`/`TE101101`). */
export type CodigoMotivoCancelamento = '1' | '2' | '9';

export interface DadosEventoCancelamento {
  chaveAcesso: string;
  cnpjAutor: string;
  nPedRegEvento: number;
  /** e101101/cMotivo -- CONFIRMADO: 1=Erro na Emissão, 2=Serviço não Prestado, 9=Outros. */
  codigoMotivo: CodigoMotivoCancelamento;
  /** e101101/xMotivo -- OBRIGATÓRIO no XSD pra todo cMotivo, não só pra "9". */
  descricaoMotivo: string;
  tpAmb: '1' | '2';
}

export interface EventoCancelamentoMontado {
  idPedRegEvento: string;
  xml: string;
}

/**
 * Estrutura de `pedRegEvento/infPedReg` CONFIRMADA byte a byte contra o XSD oficial
 * (gov.br/nfse/.../documentacao-tecnica/documentacao-atual/esquemas-xsd-v1.01-20260209.zip,
 * lido em 2026-11-28 -- `pedRegEvento_v1.01.xsd`/`tiposEventos_v1.01.xsd`: `TCInfPedReg`,
 * `TE101101`). Sequência de campos (`tpAmb, verAplic, dhEvento, CNPJAutor, chNFSe,
 * nPedRegEvento, e101101{xDesc,cMotivo,xMotivo}`) já estava certa; o que estava ERRADO foi
 * o formato do `@Id`.
 *
 * `infPedReg/@Id` (TSIdPedRegEvt, `tiposSimples_v1.01.xsd`): prefixo `"PRE"` + 56 dígitos =
 * chave de acesso da NFS-e (50 dígitos) + tipo do evento (6 dígitos, ex. "101101") -- SEM
 * `nPedRegEvento` concatenado nesse Id específico (ele só aparece como elemento
 * `nPedRegEvento` dentro do `infPedReg`, e no `TSIdEvento` do elemento raiz `evento`, que
 * este módulo ainda não monta -- ver pendência abaixo). Formato anterior
 * (`"PEV"+chave+nPedRegEvento`) estava errado em 3 pontos: prefixo, dígitos do tipo de
 * evento ausentes, e position do nPedRegEvento.
 *
 * PENDÊNCIA (não bloqueante pra assinatura/transmissão, só pro elemento raiz opcional
 * `evento`): o XSD também define um elemento `evento` (TCEvento) que ENVELOPA o
 * `pedRegEvento` com seu próprio `@Id` (`TSIdEvento` = "EVT"+chave(50)+tipoEvento(6)+
 * nPedRegEvento(3), 59 dígitos) -- este código monta e assina só o `pedRegEvento` solto,
 * igual já fazia antes; confirmar contra o ambiente real se a Sefin Nacional exige esse
 * envelope no POST de transmissão de evento ou só no retorno/consulta.
 */
export function montarXmlEventoCancelamento(dados: DadosEventoCancelamento): EventoCancelamentoMontado {
  const tipoEvento = '101101';
  const idPedRegEvento = `PRE${dados.chaveAcesso}${tipoEvento}`;

  const objeto = {
    pedRegEvento: {
      infPedReg: {
        '@_Id': idPedRegEvento,
        '@_versao': '1.00',
        tpAmb: dados.tpAmb,
        verAplic: 'JOTA_FISCAL_1.0',
        dhEvento: new Date().toISOString(),
        CNPJAutor: dados.cnpjAutor,
        chNFSe: dados.chaveAcesso,
        nPedRegEvento: dados.nPedRegEvento,
        e101101: {
          xDesc: 'Cancelamento de NFS-e',
          cMotivo: dados.codigoMotivo,
          xMotivo: dados.descricaoMotivo,
        },
      },
    },
  };

  return { idPedRegEvento, xml: builder.build(objeto) };
}
