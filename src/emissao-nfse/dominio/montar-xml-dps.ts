import { XMLBuilder } from 'fast-xml-parser';
import { DadosEmissaoDps, DpsMontado } from './dps';

const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@_', format: false });

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/**
 * infDPS/@Id -- "DPS"+cMun(7)+tpInsc(1: 1=CPF,2=CNPJ)+inscriçãoFederal(14, CPF com zero à
 * esquerda)+serie(5)+nDPS(15), 45 posições. Confirmado via busca ao manual oficial (padrão
 * "DPS"+cMunEmi+tpInscFed+cpfCnpjEmitente+serieDPS+numeroDPS) -- NÃO lido byte a byte no XSD
 * baixado ainda, validar antes de transmitir contra produção real.
 */
function montarIdDps(dados: DadosEmissaoDps, inscricaoFederal: string, tpInsc: '1' | '2'): string {
  const serie = dados.serie.padStart(5, '0');
  const numero = String(dados.numeroDps).padStart(15, '0');
  return `DPS${dados.prestador.codigoMunicipio}${tpInsc}${inscricaoFederal.padStart(14, '0')}${serie}${numero}`;
}

/**
 * Monta (SEM assinar -- Fase 5) o XML do DPS a partir dos dados da empresa+serviço+valores.
 * Estrutura de `infDPS` (tpAmb, verAplic, serie, nDPS, dhEmi, dCompet, prest, toma, serv/cServ,
 * valores/trib/tribMun/issqn) levantada contra documentação oficial do Sistema Nacional NFS-e
 * (gov.br/nfse) e fontes secundárias de integradores -- NÃO é leitura campo a campo do XSD
 * `NFSe-ESQUEMAS_XSD-v1.01-20260209.zip`/`ANEXO_I-SEFIN_ADN-DPS_NFSe-SNNFSe-v1.01`. Mesmo
 * princípio de `sincronizar-das-empresa.usecase.ts` pro catálogo SERPRO: marcar
 * explicitamente o que é "levantado" vs "confirmado campo a campo", nunca apagar a ressalva
 * antes de validar contra o XSD real ou um ambiente de homologação.
 *
 * `POST /nfse` como endpoint de envio (`adn-transmissor.client.ts`) e o leiaute geral do
 * fluxo (recepção síncrona, substituição automática via `subst`) foram CONFIRMADOS contra
 * o manual oficial "Manual dos Contribuintes - Emissor Público Nacional" (gov.br/nfse,
 * lido em 2026-11-21) -- só os campos internos do XML continuam como levantamento.
 *
 * `tpEmit`/`cLocEmi` adicionados depois de ler um SDK PHP real (Rainzart/nfse-nacional,
 * `exemples/MakeDps.php`) que monta um DPS completo -- essa mesma fonte mostra
 * `serv.locPrest` (município de PRESTAÇÃO do serviço, pode ser diferente do município do
 * prestador) e `valores.trib.tribMun.tribISSQN/tpImunidade/tpRetISSQN` em vez do
 * `issqn.pAliq/vISS` simplificado usado aqui -- **gap conhecido, não corrigido**: faltam
 * campos reais (regime tributário/`regTrib`, imunidade, retenção) que no leiaute completo
 * aparentemente têm peso maior que a simplificação atual. Não ampliar o builder com mais
 * suposição em cima de SDK de terceiro sem XSD oficial -- próximo passo é abrir o
 * `ANEXO_I-SEFIN_ADN-DPS_NFSe-SNNFSe-v1.01.xlsx` de verdade antes de produção real.
 */
export function montarXmlDps(dados: DadosEmissaoDps): DpsMontado {
  const inscricaoFederal = dados.prestador.cnpj ?? dados.prestador.cpf;
  if (!inscricaoFederal) {
    throw new Error('Prestador sem CNPJ nem CPF -- não é possível montar o DPS');
  }
  const tpInsc: '1' | '2' = dados.prestador.cnpj ? '2' : '1';
  const idDps = montarIdDps(dados, somenteDigitos(inscricaoFederal), tpInsc);

  const valorServico = dados.servico.valorServico;
  const valorIss = Math.round(valorServico * (dados.servico.aliquotaIss / 100) * 100) / 100;

  const objetoDps = {
    DPS: {
      infDPS: {
        '@_Id': idDps,
        '@_versao': '1.00',
        tpAmb: dados.tpAmb,
        dhEmi: new Date().toISOString(),
        verAplic: 'JOTA_FISCAL_1.0',
        serie: dados.serie,
        nDPS: String(dados.numeroDps),
        dCompet: dados.dataCompetencia,
        // tpEmit=1 (Prestador) -- único emissor suportado na v1 (empresa emite a própria
        // nota). cLocEmi = município de onde o DPS é emitido, default = município do
        // prestador (v1 não modela emissão remota/por terceiro).
        tpEmit: '1',
        cLocEmi: dados.prestador.codigoMunicipio,
        ...(dados.substituicao
          ? {
              subst: {
                chSubstda: dados.substituicao.chaveNfseSubstituida,
                cMotivo: dados.substituicao.codigoMotivo,
                ...(dados.substituicao.descricaoMotivo ? { xMotivo: dados.substituicao.descricaoMotivo } : {}),
              },
            }
          : {}),
        prest: {
          ...(dados.prestador.cnpj ? { CNPJ: dados.prestador.cnpj } : { CPF: dados.prestador.cpf }),
          IM: dados.prestador.inscricaoMunicipal,
        },
        toma: {
          ...(dados.tomador.cnpj ? { CNPJ: dados.tomador.cnpj } : {}),
          ...(dados.tomador.cpf ? { CPF: dados.tomador.cpf } : {}),
          ...(dados.tomador.nome ? { xNome: dados.tomador.nome } : {}),
        },
        serv: {
          // locPrest -- município onde o serviço foi efetivamente prestado; v1 assume igual
          // ao município do prestador (não modela prestação fora da sede).
          locPrest: { cLocPrestacao: dados.prestador.codigoMunicipio },
          cServ: {
            cTribNac: dados.servico.codigoTributacaoNacional,
            xDescServ: dados.servico.descricao,
          },
        },
        valores: {
          vServPrest: { vServ: valorServico.toFixed(2) },
          trib: {
            tribMun: {
              issqn: {
                pAliq: dados.servico.aliquotaIss.toFixed(4),
                vISS: valorIss.toFixed(2),
              },
            },
          },
        },
      },
    },
  };

  return { idDps, xml: builder.build(objetoDps) };
}
