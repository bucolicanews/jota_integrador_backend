import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PAGTOWEB = 'PAGTOWEB';
const ID_SERVICO_COMPROVANTE = 'COMPARRECADACAO72';
const CUSTO_OPERACAO = 'COMPROVANTE_ARRECADACAO';

/**
 * COMPARRECADACAO72 (PAGTOWEB, funcionalidade Emitir -- confirmada contra a doc oficial
 * em 2026-12-02). PAGTOWEB JÁ tem histórico real de rejeitar payload da própria doc
 * oficial (`PAGAMENTOS71`/`sincronizar-das-empresa.usecase.ts`: "toda tentativa real
 * devolveu Dados inválidos") -- trate este serviço com a MESMA desconfiança, testar
 * contra o trial antes de qualquer suposição de que funciona.
 *
 * Diferente dos demais serviços novos desta rodada: a resposta `dados` é o PDF em
 * base64 DIRETO (sem objeto estruturado por volta) -- confirmado na doc oficial.
 */
@Injectable()
export class EmitirComprovanteArrecadacaoUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, numeroDocumento: string): Promise<RegistroHistoricoConsulta> {
    if (!numeroDocumento || numeroDocumento.length > 17) {
      throw new BadRequestException('numeroDocumento inválido (máximo 17 caracteres)');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PAGTOWEB,
      idServico: ID_SERVICO_COMPROVANTE,
      dados: JSON.stringify({ numeroDocumento }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Emitir comprovante de arrecadação -- documento ${numeroDocumento}`,
      funcionalidade: 'Emitir',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível emitir o comprovante no momento');
    }

    const corpoObj = resposta.corpo as { dados?: string };
    const pdfBase64 = corpoObj?.dados ?? null;
    if (!pdfBase64) {
      throw new NotFoundException('SERPRO não devolveu o comprovante nesta tentativa');
    }

    const comprovanteRef = await this.storage.armazenar(empresaId, ID_SERVICO_COMPROVANTE, pdfBase64);
    const registro = await this.historico.salvar(empresaId, ID_SERVICO_COMPROVANTE, { numeroDocumento, comprovanteRef });
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }
}
