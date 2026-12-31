import { ModoParcelamento, ParcelaGerada, StatusContaReceber } from '../../dominio/conta-receber';

export interface ParcelaContaReceber {
  id: string;
  contaReceberId: string;
  empresaId: string;
  numeroParcela: number;
  valorParcela: number;
  dataVencimento: string;
  cancelada: boolean;
  valorRecebido: number;
  status: StatusContaReceber;
}

export interface ContaReceber {
  id: string;
  empresaId: string;
  clienteId: string | null;
  clienteNome: string;
  descricao: string;
  valorTotal: number;
  dataEmissao: string;
  contaPatrimonialId: string;
  contaResultadoId: string;
  cancelada: boolean;
  criadoPor: string;
  criadoEm: string;
  valorRecebido: number;
  status: StatusContaReceber;
  /** Calculado, não persistido -- ver `existeLancamentoAtivoParaDocumento`. false quando o lançamento de competência original foi estornado e nenhum outro o substituiu. */
  temLancamentoAtivo: boolean;
  /** NFS-e (emissao-nfse/notas_fiscais_emitidas) gerada a partir desta conta, se já houver -- "Gerar nota" preenche; null até então. */
  notaFiscalEmitidaId: string | null;
  parcelas: ParcelaContaReceber[];
}

export interface DadosNovaContaReceber {
  empresaId: string;
  clienteId?: string | null;
  clienteNome: string;
  descricao: string;
  contaPatrimonialId: string;
  contaResultadoId: string;
  dataEmissao: string;
  criadoPor: string;
  modo: ModoParcelamento;
  valor: number;
  quantidadeParcelas: number;
  primeiroVencimento: string;
  intervaloDias: number;
  /** Só pra modo='explicito' -- parcelas literais (ex: cobr/dup de uma nota fiscal), nunca recalculadas. */
  parcelasExplicitas?: ParcelaGerada[];
}

export interface RecebimentoContaReceber {
  id: string;
  parcelaId: string;
  empresaId: string;
  contaBancariaId: string;
  valorRecebido: number;
  dataRecebimento: string;
  lancamentoId: string;
  estornado: boolean;
  criadoPor: string;
  criadoEm: string;
}

export interface DadosNovoRecebimento {
  parcelaId: string;
  empresaId: string;
  contaBancariaId: string;
  valorRecebido: number;
  dataRecebimento: string;
  lancamentoId: string;
  criadoPor: string;
}

export interface FiltroContasReceber {
  status?: StatusContaReceber;
  /** Usado pelo relatório de impressão de NFS-e pendente pra mostrar a forma de pagamento/parcelamento vinculada, sem o módulo de emissão de NFS-e depender do de contas a receber (acoplamento fica só no frontend). */
  notaFiscalEmitidaId?: string;
}

export interface ContasReceberRepositorioPort {
  criarComParcelas(dados: DadosNovaContaReceber): Promise<string>;
  listarPorEmpresa(empresaId: string, filtro?: FiltroContasReceber): Promise<ContaReceber[]>;
  obterPorId(id: string): Promise<ContaReceber | null>;
  cancelar(id: string): Promise<void>;
  /** Hard delete (cabeçalho+parcelas+recebimentos) -- só chamado pela usecase depois de validar cancelada+sem recebimento. FK de contratos_gerados/contratos_aditivos bloqueia se a conta ainda estiver vinculada. */
  excluir(id: string): Promise<void>;
  /** Corrige as contas de D/C de uma conta a receber já criada -- usado quando a Configuração de Contratos é corrigida depois que a conta nasceu, pra "Realizar lançamento novamente" lançar na conta certa (sem isso, ficaria preso na conta antiga congelada na criação). */
  atualizarContasContabeis(id: string, contaPatrimonialId: string, contaResultadoId: string): Promise<void>;
  /** Setado uma vez, pelo fluxo "Gerar nota" do módulo de emissão de NFS-e -- nunca sobrescrito depois. */
  vincularNotaFiscalEmitida(id: string, notaFiscalEmitidaId: string): Promise<void>;

  obterParcela(id: string): Promise<ParcelaContaReceber | null>;

  criarRecebimento(dados: DadosNovoRecebimento): Promise<RecebimentoContaReceber>;
  listarRecebimentosDaParcela(parcelaId: string): Promise<RecebimentoContaReceber[]>;
  obterRecebimento(id: string): Promise<RecebimentoContaReceber | null>;
  marcarRecebimentoEstornado(id: string): Promise<void>;
}

export const CONTAS_RECEBER_REPOSITORIO = Symbol('CONTAS_RECEBER_REPOSITORIO');
