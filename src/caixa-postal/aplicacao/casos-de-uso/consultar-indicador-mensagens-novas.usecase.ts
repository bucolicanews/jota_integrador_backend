import { ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { DebitarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/debitar-creditos.usecase';
import { EstornarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { custoDaOperacao } from '../../../creditos/dominio/credito';
import { SaldoInsuficienteError } from '../../../creditos/aplicacao/portas/creditos-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CONSULTAS_SERPRO_REPOSITORIO, ConsultasSerproRepositorioPort } from '../../../serpro/aplicacao/portas/consultas-serpro-repositorio.port';
import { SERPRO_GATEWAY, SerproGatewayPort } from '../../../serpro/aplicacao/portas/serpro-gateway.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';

const ID_SISTEMA_CAIXA_POSTAL = 'CAIXAPOSTAL';
const ID_SERVICO_INDICADOR = 'INNOVAMSG63';
const CUSTO_OPERACAO = 'CAIXA_POSTAL';

export type IndicadorMensagensNovas = 'nenhuma' | 'uma' | 'varias';

/**
 * INNOVAMSG63 (CAIXAPOSTAL, funcionalidade Consultar -- default) -- indicador rápido
 * ("tem mensagem nova?") sem listar, mais barato que sincronizar a caixa inteira
 * (MSGCONTRIBUINTE61, já em produção). NUNCA testado contra o SERPRO -- o CNPJ trial
 * padrão (`00000000000000`) é assumido por analogia com MSGDETALHAMENTO62 (mesmo
 * sistema, já confirmado nesse valor), mas MSGCONTRIBUINTE61 (também CAIXAPOSTAL) exige
 * `99999999999999` -- confirmar qual este serviço aceita antes de produção.
 */
@Injectable()
export class ConsultarIndicadorMensagensNovasUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(SERPRO_GATEWAY) private readonly gateway: SerproGatewayPort,
    @Inject(CONSULTAS_SERPRO_REPOSITORIO) private readonly consultasRepositorio: ConsultasSerproRepositorioPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly debitarCreditos: DebitarCreditosUseCase,
    private readonly estornarCreditos: EstornarCreditosUseCase,
  ) {}

  async executar(empresaId: string): Promise<IndicadorMensagensNovas> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    await this.exigirAssinaturaAtiva.executar(empresaId);

    try {
      await this.debitarCreditos.executar(empresa.contadorId, empresaId, CUSTO_OPERACAO, `Consultar indicador de mensagens novas -- empresa ${empresaId}`);
    } catch (erro) {
      if (erro instanceof SaldoInsuficienteError) {
        throw new ForbiddenException('Saldo de créditos insuficiente pra consultar o Caixa Postal');
      }
      throw erro;
    }

    let sucesso = false;
    let codigoErro: string | null = null;
    let indicador: number | null = null;

    try {
      const resposta = await this.gateway.consultar({
        idSistema: ID_SISTEMA_CAIXA_POSTAL,
        idServico: ID_SERVICO_INDICADOR,
        contribuinteCnpj: empresa.cnpj,
        empresaId: empresa.id,
        modoAcessoSerpro: empresa.modoAcessoSerpro,
        // Testado contra produção em 2026-12-02 (CNPJ real, acesso via certificado_proprio
        // já validado em CONSULTIMADECREC14 no mesmo teste) -- HTTP 400 tanto com dados=""
        // (doc oficial) quanto com dados="{}" (tentativa de correção). Causa raiz NÃO
        // determinada -- pode ser payload ainda errado, ou (mais provável, dado que
        // CONSULTIMADECREC14/PGDASD funcionou pro mesmo CNPJ/auth) a outorga real na
        // Receita Federal pro CNPJ da Jota (Role-Type TERCEIROS, único cert usado por
        // VerificarAcessoSerproSupabase/SerproAuthService hoje) não cobrir CAIXAPOSTAL
        // pra este CNPJ especificamente -- `certificados`/`procuracoes` local não
        // garantem que a outorga real no eCAC cobre o sistema certo (ver nota do módulo
        // SERPRO: "Modo B ainda sem chamador real" -- acesso é sempre via o cert único da
        // Jota, nunca por CNPJ). Nunca vazar o corpo do erro (docs/SEGURANCA.md §3) --
        // sem mais pistas sem investigar fora do código.
        dados: '{}',
      });
      sucesso = resposta.sucesso;
      if (sucesso) {
        indicador = this.extrairIndicador(resposta.corpo);
      } else {
        codigoErro = `HTTP_${resposta.statusHttp}`;
      }
    } catch {
      codigoErro = 'ERRO_COMUNICACAO';
    }

    if (!sucesso) {
      await this.estornarCreditos.executar(empresa.contadorId, empresaId, custoDaOperacao(CUSTO_OPERACAO), `Consultar indicador de mensagens novas falhou (${codigoErro})`);
    }

    await this.consultasRepositorio.registrar({
      contadorId: empresa.contadorId,
      empresaId,
      idSistema: ID_SISTEMA_CAIXA_POSTAL,
      idServico: ID_SERVICO_INDICADOR,
      sucesso,
      codigoErro,
      creditosConsumidos: sucesso ? custoDaOperacao(CUSTO_OPERACAO) : 0,
    });

    if (!sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar o Caixa Postal no momento');
    }

    if (indicador === 1) return 'uma';
    if (indicador !== null && indicador >= 2) return 'varias';
    return 'nenhuma';
  }

  /** `corpo.dados` é uma STRING contendo JSON aninhado, mesmo padrão de MSGCONTRIBUINTE61 (`sincronizar-mensagens.usecase.ts`). */
  private extrairIndicador(corpo: unknown): number | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { indicadorMensagensNovas?: number };
      return parsed.indicadorMensagensNovas ?? null;
    } catch {
      return null;
    }
  }
}
