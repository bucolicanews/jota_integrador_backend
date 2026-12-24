import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CriarTarefaUseCase } from '../../tarefas/aplicacao/casos-de-uso/criar-tarefa.usecase';
import { NOTIFICACOES_REPOSITORIO, NotificacoesRepositorioPort } from '../../tarefas/aplicacao/portas/notificacoes-repositorio.port';
import { USUARIOS_REPOSITORIO, Usuario, UsuariosRepositorioPort } from '../../auth/aplicacao/portas/usuarios-repositorio.port';
import { EmailLicencaVencimentoService } from './email-licenca-vencimento.service';
import { LICENCAS_REPOSITORIO, LicencaParaProcessar, LicencasRepositorioPort } from '../aplicacao/portas/licencas-repositorio.port';

const MESES_POR_FREQUENCIA: Record<string, number> = {
  mensal: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

const hojeIso = (): string => new Date().toISOString().slice(0, 10);

const adicionarDias = (dataIso: string, dias: number): string => {
  const data = new Date(`${dataIso}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
};

const adicionarMeses = (dataIso: string, meses: number): string => {
  const data = new Date(`${dataIso}T00:00:00Z`);
  data.setUTCMonth(data.getUTCMonth() + meses);
  return data.toISOString().slice(0, 10);
};

/**
 * Diário (não precisa ser mais frequente -- vencimento de licença é por dia, nunca por
 * hora): pra toda licença ativa que já entrou na janela de antecedência, gera a Tarefa do
 * ciclo (reaproveita CriarTarefaUseCase -- licença É uma tarefa recorrente, não duplica
 * o Kanban), alerta (in-app + email) os usuários certos, e avança proximo_vencimento.
 * Idempotente via licencas_geracoes/licencas_alertas_enviados -- rodar 2x no mesmo dia
 * nunca duplica tarefa nem alerta (ver migration 20261224000001_modulo_licencas.sql).
 */
@Injectable()
export class LicencasRecorrenciaCron {
  private readonly logger = new Logger(LicencasRecorrenciaCron.name);

  constructor(
    @Inject(LICENCAS_REPOSITORIO) private readonly licencasRepositorio: LicencasRepositorioPort,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuariosRepositorio: UsuariosRepositorioPort,
    @Inject(NOTIFICACOES_REPOSITORIO) private readonly notificacoesRepositorio: NotificacoesRepositorioPort,
    private readonly criarTarefa: CriarTarefaUseCase,
    private readonly emailLicencaVencimento: EmailLicencaVencimentoService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async executar(): Promise<void> {
    const hoje = hojeIso();
    const licencas = await this.licencasRepositorio.listarParaProcessar();
    for (const licenca of licencas) {
      if (hoje < adicionarDias(licenca.proximoVencimento, -licenca.diasAntecedenciaAlerta)) {
        continue; // ainda fora da janela de antecedência
      }
      try {
        await this.processarCiclo(licenca);
      } catch (erro) {
        this.logger.error(`Falha processando licença ${licenca.id} (${licenca.nome}): ${(erro as Error).message}`);
      }
    }
  }

  private async processarCiclo(licenca: LicencaParaProcessar): Promise<void> {
    const vencimentoReferente = licenca.proximoVencimento;

    let geracao = await this.licencasRepositorio.obterGeracao(licenca.id, vencimentoReferente);
    if (!geracao) {
      const tarefa = await this.criarTarefa.executar({
        empresaId: licenca.empresaId,
        quadroId: licenca.quadroId,
        colunaId: licenca.colunaInicialId,
        titulo: licenca.nome,
        descricao: licenca.descricao,
        criadoPor: licenca.criadoPor,
        atribuidoA: null,
        prioridade: 'media',
        prazo: licenca.proximoVencimento,
        tempoEstimadoHoras: null,
      });
      await this.licencasRepositorio.registrarGeracao(licenca.id, tarefa.id, vencimentoReferente);
      geracao = { id: '', licencaId: licenca.id, tarefaId: tarefa.id, vencimentoReferente, geradoEm: hojeIso() };
      this.logger.log(`Licença "${licenca.nome}" (${licenca.id}): tarefa ${tarefa.id} gerada pro ciclo ${vencimentoReferente}.`);
    }

    if (!(await this.licencasRepositorio.jaAlertou(licenca.id, vencimentoReferente))) {
      await this.alertar(licenca, geracao.tarefaId);
      await this.licencasRepositorio.registrarAlertaEnviado(licenca.id, vencimentoReferente);
    }

    const proximoVencimento =
      licenca.frequencia === 'personalizada'
        ? adicionarDias(licenca.proximoVencimento, licenca.intervaloDias ?? 30)
        : adicionarMeses(licenca.proximoVencimento, MESES_POR_FREQUENCIA[licenca.frequencia]);
    await this.licencasRepositorio.avancarVencimento(licenca.id, proximoVencimento);
  }

  /** Sempre a própria empresa; + o contador dono da carteira SE a licença é de uma empresa-CLIENTE (pedido explícito do usuário -- "o contador recebe o alerta das empresas cadastradas por ele"). */
  private async alertar(licenca: LicencaParaProcessar, tarefaId: string): Promise<void> {
    const destinatarios = await this.usuariosRepositorio.listar({ contadorId: null, empresaIds: [licenca.empresaId] });
    if (licenca.empresaTipo === 'cliente') {
      const usuariosContador = await this.usuariosRepositorio.listar({ contadorId: licenca.empresaContadorId, empresaIds: [] });
      destinatarios.push(...usuariosContador);
    }

    for (const usuario of destinatarios) {
      await this.notificarUsuario(usuario, licenca, tarefaId);
    }
  }

  private async notificarUsuario(usuario: Usuario, licenca: LicencaParaProcessar, tarefaId: string): Promise<void> {
    const mensagem = `Licença "${licenca.nome}" vence em ${licenca.proximoVencimento}.`;
    await this.notificacoesRepositorio.criar({ usuarioId: usuario.id, tarefaId, mensagem });
    await this.emailLicencaVencimento.enviarAlertaVencimento({
      email: usuario.email,
      nomeLicenca: licenca.nome,
      vencimento: licenca.proximoVencimento,
    });
  }
}
