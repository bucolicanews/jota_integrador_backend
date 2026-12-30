import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CLIENTES_REPOSITORIO, Cliente, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import { CancelarContaReceberUseCase } from '../../../contas-a-receber/aplicacao/casos-de-uso/cancelar-conta-receber.usecase';
import { CriarContaReceberUseCase } from '../../../contas-a-receber/aplicacao/casos-de-uso/criar-conta-receber.usecase';
import { gerarParcelas, ModoParcelamento } from '../../../contas-a-receber/dominio/conta-receber';
import { CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../../contadores/aplicacao/portas/contadores-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { podeEditarConteudo } from '../../dominio/contrato';
import { renderizarTags } from '../../../common/tags/renderizar-tags';
import { resolverDadosEmpresaParaTags, resolverTagsAutomaticas, resolverTagsDeBlocos } from '../../dominio/contrato';
import { CONTRATOS_REPOSITORIO, ContratoGerado, ContratosRepositorioPort } from '../portas/contratos-repositorio.port';
import { ObterValorPlanoAtivoService } from './obter-valor-plano-ativo.service';
import { DadosParcelamentoContrato } from './criar-contrato.usecase';

export interface DadosEditarContrato {
  clienteId: string | null;
  empresaContraparteId: string | null; // exatamente um de clienteId/empresaContraparteId
  titulo: string;
  valoresTagsManuais: Record<string, string>;
  valorTotal: number | null;
  parcelamento: DadosParcelamentoContrato | null; // obrigatório quando valorTotal != null
  incluirValorPlano: boolean;
  cobrancaBloqueioAutomatico: boolean;
}

/**
 * Espelha CriarContratoUseCase (mesmo recálculo de tags/conteúdo/financeiro a partir do
 * modelo original do contrato -- modeloId nunca muda numa edição) com um passo a mais na
 * frente: se já existe financeiro antigo (conta_receber ou o par receber/pagar de uma
 * cobrança interna), ele é desfeito ANTES de recriar -- CancelarContaReceberUseCase e
 * estornarCobrancaInternaDoContrato já bloqueiam sozinhos se houver recebimento/pagamento
 * registrado, o que é o comportamento certo: não dá pra editar valor de algo já pago.
 */
@Injectable()
export class AtualizarContratoUseCase {
  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientes: ClientesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresas: EmpresasRepositorioPort,
    @Inject(CONTADORES_REPOSITORIO) private readonly contadores: ContadoresRepositorioPort,
    private readonly obterValorPlanoAtivo: ObterValorPlanoAtivoService,
    private readonly cancelarContaReceber: CancelarContaReceberUseCase,
    private readonly criarContaReceber: CriarContaReceberUseCase,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(id: string, empresaId: string, dados: DadosEditarContrato, usuarioId: string): Promise<ContratoGerado> {
    if ((dados.clienteId != null) === (dados.empresaContraparteId != null)) {
      throw new BadRequestException('Informe exatamente um: clienteId ou empresaContraparteId');
    }

    const contrato = await this.repositorio.obterContratoPorId(id);
    if (!contrato || contrato.empresaId !== empresaId) {
      throw new NotFoundException('Contrato não encontrado');
    }
    if (!podeEditarConteudo(contrato.status)) {
      throw new BadRequestException('Só é possível editar um contrato em rascunho ou pendente de assinatura');
    }

    const modelo = contrato.modeloId ? await this.repositorio.obterModeloPorId(contrato.modeloId) : null;
    if (!modelo) {
      throw new NotFoundException('Modelo de contrato não encontrado');
    }

    const empresa = await this.empresas.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    let cliente: Cliente | null = null;
    if (dados.clienteId) {
      cliente = await this.clientes.obterPorId(dados.clienteId);
      if (!cliente || cliente.empresaId !== empresaId) {
        throw new NotFoundException('Cliente não encontrado');
      }
    }

    const empresaVinculadaParaPlano = cliente?.empresaVinculadaId ?? dados.empresaContraparteId ?? null;
    const valorPlanoIncluido =
      dados.incluirValorPlano && empresaVinculadaParaPlano ? await this.obterValorPlanoAtivo.executar(empresaVinculadaParaPlano) : 0;
    const valorTotalEfetivo = dados.valorTotal != null || valorPlanoIncluido > 0 ? (dados.valorTotal ?? 0) + valorPlanoIncluido : null;

    if (valorTotalEfetivo != null && valorTotalEfetivo > 0 && !dados.parcelamento) {
      throw new BadRequestException('Contrato com valor precisa informar o parcelamento');
    }

    const contadorEmissor = empresa.tipo === 'interna_contador' ? await this.contadores.buscarPorId(empresa.contadorId) : null;
    const dadosEmpresaTags = resolverDadosEmpresaParaTags(empresa, contadorEmissor);
    const tagsBlocos = resolverTagsDeBlocos(await this.repositorio.listarBlocosPorEmpresa(empresaId));

    let nomeContraparte: string;
    let valoresTags: Record<string, string>;
    let configCredora: Awaited<ReturnType<ContratosRepositorioPort['obterConfiguracao']>> = null;
    let configDevedora: Awaited<ReturnType<ContratosRepositorioPort['obterConfiguracao']>> = null;

    const financeiroParaTags = {
      valorTotal: valorTotalEfetivo,
      quantidadeParcelas: dados.parcelamento?.quantidadeParcelas ?? null,
      modo: dados.parcelamento?.modo ?? null,
      primeiroVencimento: dados.parcelamento?.primeiroVencimento ?? null,
    };

    if (cliente) {
      nomeContraparte = cliente.nome;
      valoresTags = { ...dados.valoresTagsManuais, ...resolverTagsAutomaticas(cliente, dadosEmpresaTags, financeiroParaTags), ...tagsBlocos };
    } else {
      const empresaContraparte = await this.empresas.buscarPorId(dados.empresaContraparteId!);
      if (!empresaContraparte) {
        throw new NotFoundException('Empresa contraparte não encontrada');
      }
      nomeContraparte = empresaContraparte.razaoSocial;
      valoresTags = {
        ...dados.valoresTagsManuais,
        ...resolverTagsAutomaticas(
          { nome: empresaContraparte.razaoSocial, razaoSocial: empresaContraparte.razaoSocial, documento: empresaContraparte.cnpj, email: null, telefone: null, endereco: null },
          dadosEmpresaTags,
          financeiroParaTags,
        ),
        ...tagsBlocos,
      };
    }

    if (valorTotalEfetivo != null && valorTotalEfetivo > 0 && dados.parcelamento) {
      if (cliente) {
        configCredora = await this.repositorio.obterConfiguracao(empresaId);
        if (!configCredora?.contaPatrimonialReceberId || !configCredora.contaResultadoReceitaId) {
          throw new BadRequestException('Configure as contas contábeis de contratos (empresas/:empresaId/contratos/configuracao) antes de gerar um contrato com valor');
        }
      } else {
        [configCredora, configDevedora] = await Promise.all([
          this.repositorio.obterConfiguracao(empresaId),
          this.repositorio.obterConfiguracao(dados.empresaContraparteId!),
        ]);
        if (!configCredora?.contaPatrimonialReceberId || !configCredora.contaResultadoReceitaId) {
          throw new BadRequestException('Configure as contas contábeis de contratos da empresa emissora antes de gerar uma cobrança com valor');
        }
        if (!configDevedora?.contaPatrimonialPagarId || !configDevedora.contaResultadoDespesaId) {
          throw new BadRequestException('A empresa contraparte precisa configurar as contas de contas a pagar/despesa antes de receber uma cobrança');
        }
      }
    }

    const conteudoRenderizado = renderizarTags(modelo.conteudoTemplate, valoresTags);

    // Financeiro antigo desfeito ANTES de recriar -- nunca edita um lançamento existente.
    if (contrato.contaReceberId) {
      if (contrato.empresaContraparteId) {
        await this.repositorio.estornarCobrancaInternaDoContrato(contrato.id, 'Contrato editado', usuarioId);
      } else {
        await this.cancelarContaReceber.executar(contrato.contaReceberId, empresaId, usuarioId);
      }
    }

    let contaReceberId: string | null = null;
    let contaPagarId: string | null = null;

    if (valorTotalEfetivo != null && valorTotalEfetivo > 0 && dados.parcelamento) {
      if (cliente) {
        contaReceberId = await this.criarContaReceber.executar({
          empresaId,
          clienteId: dados.clienteId!,
          clienteNome: nomeContraparte,
          descricao: `Contrato: ${dados.titulo}`,
          contaPatrimonialId: configCredora!.contaPatrimonialReceberId!,
          contaResultadoId: configCredora!.contaResultadoReceitaId!,
          dataEmissao: new Date().toISOString().slice(0, 10),
          criadoPor: usuarioId,
          modo: dados.parcelamento.modo,
          valor: valorTotalEfetivo,
          quantidadeParcelas: dados.parcelamento.quantidadeParcelas,
          primeiroVencimento: dados.parcelamento.primeiroVencimento,
          intervaloDias: dados.parcelamento.intervaloDias,
        });
      } else {
        const parcelasGeradas = gerarParcelas(
          dados.parcelamento.modo,
          valorTotalEfetivo,
          dados.parcelamento.quantidadeParcelas,
          dados.parcelamento.primeiroVencimento,
          dados.parcelamento.intervaloDias,
        );

        const resultado = await this.repositorio.emitirCobrancaInterna({
          empresaCredoraId: empresaId,
          nomeDevedor: nomeContraparte,
          contaPatrimonialCredoraId: configCredora!.contaPatrimonialReceberId!,
          contaResultadoCredoraId: configCredora!.contaResultadoReceitaId!,
          empresaDevedoraId: dados.empresaContraparteId!,
          nomeCredor: empresa.razaoSocial,
          contaResultadoDevedoraId: configDevedora!.contaResultadoDespesaId!,
          contaPatrimonialDevedoraId: configDevedora!.contaPatrimonialPagarId!,
          descricao: `Contrato: ${dados.titulo}`,
          dataEmissao: new Date().toISOString().slice(0, 10),
          criadoPor: usuarioId,
          parcelas: parcelasGeradas,
          contratoId: contrato.id,
        });
        contaReceberId = resultado.contaReceberId;
        contaPagarId = resultado.contaPagarId;
      }
    }

    await this.repositorio.atualizarContrato(id, {
      titulo: dados.titulo,
      clienteId: dados.clienteId,
      empresaContraparteId: dados.empresaContraparteId,
      valoresTags,
      conteudoRenderizado,
      valorTotal: valorTotalEfetivo,
      contaReceberId,
      contaPagarId,
      incluirValorPlano: valorPlanoIncluido > 0,
      cobrancaBloqueioAutomatico: dados.cobrancaBloqueioAutomatico,
    });

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'ATUALIZAR_CONTRATO',
      recurso: `contratos:${id}`,
      dadosAntigos: { titulo: contrato.titulo, clienteId: contrato.clienteId, empresaContraparteId: contrato.empresaContraparteId, valorTotal: contrato.valorTotal },
      dadosNovos: { titulo: dados.titulo, clienteId: dados.clienteId, empresaContraparteId: dados.empresaContraparteId, valorTotal: valorTotalEfetivo, contaReceberId, contaPagarId },
    });

    return (await this.repositorio.obterContratoPorId(id))!;
  }
}
