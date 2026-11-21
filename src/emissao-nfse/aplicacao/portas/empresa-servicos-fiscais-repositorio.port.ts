import { DadosNovoServicoFiscal, EmpresaServicoFiscal } from '../../dominio/empresa-servico-fiscal';

export interface EmpresaServicosFiscaisRepositorioPort {
  criar(dados: DadosNovoServicoFiscal): Promise<EmpresaServicoFiscal>;
  listarPorEmpresa(empresaId: string): Promise<EmpresaServicoFiscal[]>;
  buscarPorCodigo(empresaId: string, codigoTributacaoNacional: string): Promise<EmpresaServicoFiscal | null>;
}

export const EMPRESA_SERVICOS_FISCAIS_REPOSITORIO = Symbol('EMPRESA_SERVICOS_FISCAIS_REPOSITORIO');
