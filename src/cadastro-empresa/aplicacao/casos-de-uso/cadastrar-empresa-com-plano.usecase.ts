import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { AtivarAssinaturaManualUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/ativar-assinatura-manual.usecase';
import { IniciarPagamentoAssinaturaCreditosUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/iniciar-pagamento-assinatura-creditos.usecase';
import { Assinatura } from '../../../assinaturas/aplicacao/portas/assinaturas-repositorio.port';
import { CriarUsuarioUseCase, ResultadoCriarUsuario } from '../../../auth/aplicacao/casos-de-uso/criar-usuario.usecase';
import { USUARIOS_REPOSITORIO, UsuariosRepositorioPort } from '../../../auth/aplicacao/portas/usuarios-repositorio.port';
import { Papel } from '../../../auth/dominio/papel';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import { CriarEmpresaUseCase } from '../../../empresas/aplicacao/casos-de-uso/criar-empresa.usecase';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ModoAcessoSerpro, RegimeTributario } from '../../../empresas/dominio/empresa';
import { ModeloPlanoContas } from '../../../plano-de-contas/dominio/modelos-plano-contas';
import { SemearPlanoContasUseCase } from '../../../plano-de-contas/aplicacao/casos-de-uso/semear-plano-contas.usecase';
import { AplicarConfiguracaoLancamentosPadraoUseCase } from '../../../configuracao-lancamentos-padrao/aplicacao/casos-de-uso/aplicar-configuracao-lancamentos-padrao.usecase';

export type CobrancaCadastroEmpresa = 'gratis' | 'contador_paga_agora' | 'cliente_paga_depois';

export interface EntradaCadastrarEmpresaComPlano {
  contadorId: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
  regimeTributario: RegimeTributario | null;
  modoAcessoSerpro: ModoAcessoSerpro;
  /** Opcional -- quando informado, semeia o plano de contas da empresa com esse modelo padrão. */
  planoContasModelo?: ModeloPlanoContas | null;
  planoId: string;
  cobranca: CobrancaCadastroEmpresa;
  /** Obrigatório quando cobranca !== 'gratis'. */
  metodo?: 'pix' | 'cartao';
  /** Obrigatório quando metodo='cartao' -- PagSeguro.encryptCard() no navegador, nunca número/CVV em texto puro. */
  cardEncrypted?: string;
  installments?: number;
  clienteNome: string;
  clienteEmail: string;
  /** Derivado server-side do papel do usuário autenticado -- nunca aceito do client. */
  chamadorEhPlataforma: boolean;
  /** "Promover a empresa" (Clientes.tsx) -- grava clientes.empresa_vinculada_id no cliente de origem depois de criar a empresa. Posse revalidada aqui (cliente precisa pertencer ao mesmo contador), nunca confiada do client. */
  clienteOrigemId?: string | null;
  /** Usuário autenticado que fez a chamada (contador/admin) -- audit column das 6 configs de lançamento aplicadas automaticamente junto com `planoContasModelo`. */
  executadoPorId: string;
}

export interface ResultadoCadastrarEmpresaComPlano {
  empresa: Empresa;
  /** Só preenchido no caminho 'gratis' -- nos pagos a assinatura só fica ativa quando o webhook confirmar. */
  assinatura: Assinatura | null;
  /** Só preenchido nos caminhos pagos. */
  pagamento: { pagamentoId: string; pixCode: string | null; pixQrUrl: string | null } | null;
  usuario: ResultadoCriarUsuario;
}

/**
 * Cadastro de empresa não termina mais em "empresa sem plano, travada pelo
 * AssinaturaAtivaInterceptor até alguém lembrar de ativar manualmente" -- orquestra os 3
 * passos que antes eram manuais e desconectados (criar empresa / ativar-ou-cobrar plano /
 * convidar o usuário dela), cada um reaproveitando o usecase que já existia, sem duplicar
 * regra nenhuma. Plano é SEMPRE obrigatório aqui; "grátis" é uma cobrança como qualquer
 * outra (AtivarAssinaturaManualUseCase), não uma omissão.
 *
 * Ordem importa: usuário é criado logo depois da empresa, ANTES da cobrança -- se o cartão
 * for recusado (IniciarPagamentoAssinaturaCreditosUseCase pode lançar), o login do cliente
 * já existe mesmo assim; ele só não vai conseguir usar nada até o plano ficar ativo (mesmo
 * gate de sempre, AssinaturaAtivaInterceptor). Falha em qualquer passo depois do primeiro
 * deixa a empresa já criada "pela metade", recuperável nas telas manuais que já existiam
 * antes desta orquestração (ativar plano / criar usuário) -- mesmo padrão de
 * CriarContadorUseCase, que já aceita esse mesmo risco entre seus próprios passos.
 */
@Injectable()
export class CadastrarEmpresaComPlanoUseCase {
  constructor(
    private readonly criarEmpresa: CriarEmpresaUseCase,
    private readonly ativarManual: AtivarAssinaturaManualUseCase,
    private readonly iniciarPagamento: IniciarPagamentoAssinaturaCreditosUseCase,
    private readonly criarUsuario: CriarUsuarioUseCase,
    private readonly semearPlanoContas: SemearPlanoContasUseCase,
    private readonly aplicarConfiguracaoLancamentosPadrao: AplicarConfiguracaoLancamentosPadraoUseCase,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuariosRepositorio: UsuariosRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
  ) {}

  async executar(dados: EntradaCadastrarEmpresaComPlano): Promise<ResultadoCadastrarEmpresaComPlano> {
    if (dados.cobranca !== 'gratis' && !dados.metodo) {
      throw new BadRequestException('Informe o método de pagamento (pix ou cartão)');
    }

    const empresa = await this.criarEmpresa.executar({
      contadorId: dados.contadorId,
      razaoSocial: dados.razaoSocial,
      nomeFantasia: dados.nomeFantasia,
      cnpj: dados.cnpj,
      regimeTributario: dados.regimeTributario,
      modoAcessoSerpro: dados.modoAcessoSerpro,
    });

    // Opcional -- quem não escolhe modelo segue como antes, plano de contas vazio pro
    // contador montar na mão (ver PlanoContasController).
    if (dados.planoContasModelo) {
      await this.semearPlanoContas.executar(empresa.id, dados.planoContasModelo);
      await this.aplicarConfiguracaoLancamentosPadrao.executar(empresa.id, dados.planoContasModelo, dados.executadoPorId);
    }

    const infoPapel = await this.usuariosRepositorio.buscarPapelPorNome(Papel.EMPRESARIO_DONO, { contadorId: null, empresaId: null });
    const usuario = await this.criarUsuario.executar({
      nome: dados.clienteNome,
      email: dados.clienteEmail,
      infoPapel,
      contadorId: null,
      empresaId: empresa.id,
    });

    let assinatura: Assinatura | null = null;
    let pagamento: { pagamentoId: string; pixCode: string | null; pixQrUrl: string | null } | null = null;

    if (dados.cobranca === 'gratis') {
      assinatura = await this.ativarManual.executar({
        contadorId: dados.contadorId,
        empresaId: empresa.id,
        planoId: dados.planoId,
        planoRevendaId: null,
        chamadorEhPlataforma: dados.chamadorEhPlataforma,
      });
    } else {
      pagamento = await this.iniciarPagamento.executar({
        contadorId: dados.contadorId,
        empresaId: empresa.id,
        planoId: dados.planoId,
        metodo: dados.metodo!,
        cardEncrypted: dados.cardEncrypted,
        installments: dados.installments,
        customerEmail: dados.clienteEmail,
        customerTelefoneE164: null,
      });
    }

    if (dados.clienteOrigemId) {
      await this.vincularClienteOrigem(dados.clienteOrigemId, dados.contadorId, empresa.id);
    }

    return { empresa, assinatura, pagamento, usuario };
  }

  /**
   * NUNCA best-effort -- vínculo engolido em silêncio já causou produção real (cliente
   * "promovido" com empresa criada e cobrando de verdade, mas clientes.empresa_vinculada_id
   * ficou null pra sempre sem ninguém notar, até um contrato não gerar a conta a pagar
   * esperada). Empresa/usuário/assinatura já estão comitados nesse ponto (mesmo risco que
   * CriarContadorUseCase já aceita entre seus passos) -- mas o vínculo em si é 1 UPDATE
   * simples numa linha só, não tem motivo legítimo pra falhar fora de bug/posse errada.
   * Deixa propagar: contador vê o erro na hora e sabe que precisa vincular na mão, em vez
   * de descobrir semanas depois com um lançamento financeiro faltando.
   */
  private async vincularClienteOrigem(clienteOrigemId: string, contadorId: string, empresaCriadaId: string): Promise<void> {
    const cliente = await this.clientesRepositorio.obterPorId(clienteOrigemId);
    if (!cliente) {
      throw new InternalServerErrorException(
        `Empresa ${empresaCriadaId} criada, mas o cliente de origem ${clienteOrigemId} não foi encontrado -- vincule manualmente em Clientes.`,
      );
    }
    const empresaDoCliente = await this.empresasRepositorio.buscarPorId(cliente.empresaId);
    if (!empresaDoCliente || empresaDoCliente.contadorId !== contadorId) {
      throw new ForbiddenException(
        `Empresa ${empresaCriadaId} criada, mas o cliente ${clienteOrigemId} não pertence a este contador -- vínculo recusado, vincule manualmente se for o caso.`,
      );
    }
    await this.clientesRepositorio.atualizar(clienteOrigemId, { empresaVinculadaId: empresaCriadaId });
  }
}
