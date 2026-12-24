import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Papel } from '../../auth/dominio/papel';
import { USUARIOS_REPOSITORIO, UsuariosRepositorioPort } from '../../auth/aplicacao/portas/usuarios-repositorio.port';
import { ASSINATURAS_REPOSITORIO, AssinaturasRepositorioPort } from '../../assinaturas/aplicacao/portas/assinaturas-repositorio.port';
import { BloquearEmpresaUseCase } from '../../empresas/aplicacao/casos-de-uso/bloquear-empresa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../clientes/aplicacao/portas/clientes-repositorio.port';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort, ParcelaContaReceber } from '../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { UsuarioSistemaService } from '../../common/usuario-sistema/usuario-sistema.service';
import { AvisoInadimplenciaService } from '../aplicacao/casos-de-uso/aviso-inadimplencia.service';
import { CONTRATOS_REPOSITORIO, ContratoGerado, ContratosRepositorioPort } from '../aplicacao/portas/contratos-repositorio.port';

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

// Depois do aviso, ainda esse tanto de dias em atraso pra bloquear de verdade -- dá tempo
// do contador/cliente resolver sem ser pego de surpresa. Ajustável aqui, sem migration.
const DIAS_CARENCIA_APOS_AVISO = 10;

/**
 * Contratos com cobranca_bloqueio_automatico=true: avisa (3 canais, AvisoInadimplenciaService)
 * assim que detecta atraso -- parcela do próprio contrato vencida, OU (se não incluirValorPlano)
 * a assinatura/plano da empresa vinculada ao cliente vencida. Sem reação em
 * DIAS_CARENCIA_APOS_AVISO, bloqueia a empresa vinculada de verdade (BloquearEmpresaUseCase).
 *
 * De hora em hora, mesmo padrão de AssinaturasVencimentoCron -- gate de acesso/billing,
 * não é algo que pode esperar um cron diário.
 */
@Injectable()
export class ContratosInadimplenciaCron {
  private readonly logger = new Logger(ContratosInadimplenciaCron.name);

  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly contratosRepositorio: ContratosRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(ASSINATURAS_REPOSITORIO) private readonly assinaturasRepositorio: AssinaturasRepositorioPort,
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceberRepositorio: ContasReceberRepositorioPort,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuariosRepositorio: UsuariosRepositorioPort,
    private readonly bloquearEmpresa: BloquearEmpresaUseCase,
    private readonly avisoInadimplencia: AvisoInadimplenciaService,
    private readonly usuarioSistema: UsuarioSistemaService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async executar(): Promise<void> {
    const contratos = await this.contratosRepositorio.listarComBloqueioAutomaticoAtivo();
    for (const contrato of contratos) {
      try {
        await this.processarContrato(contrato);
      } catch (erro) {
        this.logger.error(`Falha processando contrato ${contrato.id} (inadimplência): ${(erro as Error).message}`);
      }
    }
  }

  private async processarContrato(contrato: ContratoGerado): Promise<void> {
    // Dois jeitos de chegar na empresa vinculada: via clientes.empresa_vinculada_id (caso
    // de sempre, cliente tem nome/email/telefone próprios) ou direto via
    // contrato.empresaContraparteId (cobrança interna -- contato vem da própria empresa,
    // que não tem telefone cadastrado).
    let destino: { nome: string; email: string | null; telefone: string | null; empresaVinculadaId: string } | null = null;

    if (contrato.clienteId) {
      const cliente = await this.clientesRepositorio.obterPorId(contrato.clienteId);
      if (!cliente?.empresaVinculadaId) return;
      destino = { nome: cliente.nome, email: cliente.email, telefone: cliente.telefone, empresaVinculadaId: cliente.empresaVinculadaId };
    } else if (contrato.empresaContraparteId) {
      destino = { nome: '', email: null, telefone: null, empresaVinculadaId: contrato.empresaContraparteId };
    } else {
      return;
    }

    const empresaVinculada = await this.empresasRepositorio.buscarPorId(destino.empresaVinculadaId);
    if (!empresaVinculada || empresaVinculada.bloqueado) return; // já bloqueada -- nada a fazer aqui

    if (!contrato.clienteId) {
      destino.nome = empresaVinculada.razaoSocial;
      destino.email = empresaVinculada.email;
    }

    const parcelaVencida = contrato.contaReceberId ? await this.encontrarParcelaVencida(contrato.contaReceberId) : null;
    // incluirValorPlano=true -- o plano já está dentro dessa mesma parcela, checar a
    // assinatura separada seria contar o mesmo atraso duas vezes.
    const assinaturaVencida = !contrato.incluirValorPlano && !(await this.assinaturasRepositorio.buscarAtivaPorEmpresa(destino.empresaVinculadaId));

    if (!parcelaVencida && !assinaturaVencida) {
      // Em dia agora -- limpa o aviso antigo pra poder avisar de novo se atrasar de novo depois.
      if (contrato.avisoInadimplenciaEnviadoEm) {
        await this.contratosRepositorio.atualizarContrato(contrato.id, { avisoInadimplenciaEnviadoEm: null });
      }
      return;
    }

    const motivo = parcelaVencida
      ? `parcela de ${formatarMoeda(parcelaVencida.valorParcela)} vencida em ${formatarData(parcelaVencida.dataVencimento)}.`
      : 'o plano/assinatura SERPRO desta empresa está vencido.';

    if (!contrato.avisoInadimplenciaEnviadoEm) {
      await this.dispararAviso(contrato, destino, destino.empresaVinculadaId, motivo);
      await this.contratosRepositorio.atualizarContrato(contrato.id, { avisoInadimplenciaEnviadoEm: new Date().toISOString() });
      return;
    }

    const diasDesdeAviso = (Date.now() - new Date(contrato.avisoInadimplenciaEnviadoEm).getTime()) / 86_400_000;
    if (diasDesdeAviso >= DIAS_CARENCIA_APOS_AVISO) {
      const executadoPor = await this.usuarioSistema.obterOuCriarId();
      await this.bloquearEmpresa.executar(
        destino.empresaVinculadaId,
        `Bloqueio automático por inadimplência -- contrato "${contrato.titulo}" (${motivo})`,
        executadoPor,
      );
      this.logger.warn(`Empresa ${destino.empresaVinculadaId} bloqueada automaticamente (contrato ${contrato.id}).`);
    }
  }

  /** Mais antiga primeiro -- se tiver mais de uma vencida, a mensagem/motivo usa a que está atrasada há mais tempo. */
  private async encontrarParcelaVencida(contaReceberId: string): Promise<ParcelaContaReceber | null> {
    const conta = await this.contasReceberRepositorio.obterPorId(contaReceberId);
    if (!conta) return null;
    const hojeIso = new Date().toISOString().slice(0, 10);
    const vencidas = conta.parcelas
      .filter((p: ParcelaContaReceber) => !p.cancelada && p.status !== 'recebida' && p.dataVencimento < hojeIso)
      .sort((a: ParcelaContaReceber, b: ParcelaContaReceber) => a.dataVencimento.localeCompare(b.dataVencimento));
    return vencidas[0] ?? null;
  }

  private async dispararAviso(
    contrato: ContratoGerado,
    cliente: { nome: string; email: string | null; telefone: string | null },
    empresaVinculadaId: string,
    motivo: string,
  ): Promise<void> {
    const usuariosDaEmpresa = await this.usuariosRepositorio.listar({ contadorId: null, empresaIds: [empresaVinculadaId] });
    const dono = usuariosDaEmpresa.find((u) => u.papel === Papel.EMPRESARIO_DONO);

    await this.avisoInadimplencia.avisar({
      emailDestino: cliente.email,
      telefoneDestino: cliente.telefone,
      usuarioDestinoId: dono?.id ?? null,
      nomeDestino: cliente.nome,
      tituloContrato: contrato.titulo,
      motivo,
    });
  }
}
