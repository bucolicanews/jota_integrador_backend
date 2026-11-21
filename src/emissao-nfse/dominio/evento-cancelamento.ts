import { XMLBuilder } from 'fast-xml-parser';

const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@_', format: false });

export interface DadosEventoCancelamento {
  chaveAcesso: string;
  cnpjAutor: string;
  nPedRegEvento: number;
  /** Código de motivo (e101101/cMotivo) -- só "1 = Erro na Emissão" confirmado até 2026-11-21, ver pendência abaixo. */
  codigoMotivo: string;
  descricaoMotivo: string;
  tpAmb: '1' | '2';
}

export interface EventoCancelamentoMontado {
  idPedRegEvento: string;
  xml: string;
}

/**
 * PENDÊNCIA BLOQUEANTE (Fase 8, ver plano): estrutura levantada em fórum de integradores
 * (forum.nfsebrasil.com.br, 2026-11-21), NÃO confirmada contra o manual/XSD oficial:
 * `pedRegEvento/infPedReg` com `tpAmb, verAplic, dhEvento, CNPJAutor, chNFSe, nPedRegEvento,
 * e101101/xDesc/cMotivo/xMotivo`. `@Id` do `infPedReg` NÃO tem formato de concatenação
 * confirmado em nenhuma fonte vista -- usa aqui um esquema análogo ao do DPS ("PEV"+chave+
 * sequencial) só pra ter ALGUM valor estável e referenciável pela assinatura XML-DSig;
 * validar contra o XSD oficial (`ANEXO_II-SEFIN_ADN-PedRegEvt_EVT`) antes de qualquer
 * cancelamento real. Catálogo de `cMotivo` incompleto -- só "1" confirmado, resto seria
 * invenção; por isso o código fica como parâmetro livre, nunca com um enum fechado aqui.
 */
export function montarXmlEventoCancelamento(dados: DadosEventoCancelamento): EventoCancelamentoMontado {
  const idPedRegEvento = `PEV${dados.chaveAcesso}${String(dados.nPedRegEvento).padStart(2, '0')}`;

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
