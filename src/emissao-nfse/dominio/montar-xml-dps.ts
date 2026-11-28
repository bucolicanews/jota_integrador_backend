import { XMLBuilder } from 'fast-xml-parser';
import { RegimeTributario } from '../../empresas/dominio/empresa';
import { DadosEmissaoDps, DpsMontado } from './dps';

const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@_', format: false });

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/**
 * infDPS/@Id -- "DPS"+cMun(7)+tpInsc(1: 1=CPF,2=CNPJ)+inscriçãoFederal(14, CPF com zero à
 * esquerda)+serie(5)+nDPS(15), 45 posições. CONFIRMADO byte a byte contra o XSD oficial
 * (TSIdDPS, `tiposSimples_v1.01.xsd`: pattern `DPS[0-9]{42}`, 7+1+14+5+15=42).
 */
function montarIdDps(dados: DadosEmissaoDps, inscricaoFederal: string, tpInsc: '1' | '2'): string {
  const serie = dados.serie.padStart(5, '0');
  const numero = String(dados.numeroDps).padStart(15, '0');
  return `DPS${dados.prestador.codigoMunicipio}${tpInsc}${inscricaoFederal.padStart(14, '0')}${serie}${numero}`;
}

/**
 * infDPS/prest/regTrib/opSimpNac (TSOpSimpNac, OBRIGATÓRIO) -- derivado do
 * `regimeTributario` que a empresa já cadastra pro SERPRO/Integra Contador (não duplicar
 * cadastro): 1=Não Optante, 2=Optante MEI, 3=Optante ME/EPP.
 */
function opSimpNacDe(regimeTributario: RegimeTributario | null): '1' | '2' | '3' {
  if (regimeTributario === 'mei') return '2';
  if (regimeTributario === 'simples_nacional') return '3';
  return '1';
}

/**
 * Monta (SEM assinar -- Fase 5) o XML do DPS a partir dos dados da empresa+serviço+valores.
 * Estrutura de `infDPS` CONFIRMADA campo a campo contra o XSD oficial do Sistema Nacional
 * NFS-e (gov.br/nfse/.../documentacao-tecnica/documentacao-atual/
 * esquemas-xsd-v1.01-20260209.zip, lido em 2026-11-28 -- `DPS_v1.01.xsd`,
 * `tiposComplexos_v1.01.xsd`: `TCInfDPS`, `TCInfoPrestador`/`TCRegTrib`, `TCServ`,
 * `TCInfoValores`/`TCInfoTributacao`/`TCTribMunicipal`). Substitui a versão anterior deste
 * módulo, que usava um grupo `valores.trib.tribMun.issqn.{pAliq,vISS}` inferido de um SDK
 * de terceiro -- esse grupo `issqn` não existe no XSD real, e `vISS` não é campo da DPS.
 *
 * `POST /nfse` como endpoint de envio (`adn-transmissor.client.ts`) e o leiaute geral do
 * fluxo (recepção síncrona, substituição automática via `subst`) foram CONFIRMADOS contra
 * o manual oficial "Manual dos Contribuintes - Emissor Público Nacional" (gov.br/nfse,
 * lido em 2026-11-21).
 */
export function montarXmlDps(dados: DadosEmissaoDps, regimeTributarioEmpresa: RegimeTributario | null): DpsMontado {
  const inscricaoFederal = dados.prestador.cnpj ?? dados.prestador.cpf;
  if (!inscricaoFederal) {
    throw new Error('Prestador sem CNPJ nem CPF -- não é possível montar o DPS');
  }
  const tpInsc: '1' | '2' = dados.prestador.cnpj ? '2' : '1';
  const idDps = montarIdDps(dados, somenteDigitos(inscricaoFederal), tpInsc);

  const valorServico = dados.servico.valorServico;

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
        // nota, sem suporte a tpEmit 2/3 -- Tomador/Intermediário emitindo em nome dela).
        tpEmit: '1',
        // cLocEmi = município de onde o DPS é emitido, default = município do prestador
        // (v1 não modela emissão remota/por terceiro).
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
          regTrib: {
            opSimpNac: opSimpNacDe(regimeTributarioEmpresa),
            ...(dados.prestador.regimeApuracaoSimplesNacional
              ? { regApTribSN: dados.prestador.regimeApuracaoSimplesNacional }
              : {}),
            regEspTrib: dados.prestador.regimeEspecialTributacao,
          },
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
              tribISSQN: dados.servico.tribIssqn,
              ...(dados.servico.tribIssqn === '2' && dados.servico.tipoImunidadeIssqn
                ? { tpImunidade: dados.servico.tipoImunidadeIssqn }
                : {}),
              tpRetISSQN: dados.servico.tipoRetencaoIssqn,
              pAliq: dados.servico.aliquotaIss.toFixed(4),
            },
          },
        },
      },
    },
  };

  return { idDps, xml: builder.build(objetoDps) };
}
