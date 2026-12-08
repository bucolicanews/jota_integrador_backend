import { StatusCertificado, TipoCertificado } from '../../dominio/certificado';

/** Metadados apenas -- nunca inclui arquivoRef/senhaRef (esses ficam só na infraestrutura, nunca sobem até Application/Presentation). */
export interface CertificadoMetadados {
  id: string;
  empresaId: string;
  tipo: TipoCertificado;
  validadeInicio: string | null;
  validadeFim: string;
  status: StatusCertificado;
  criadoEm: string;
}

export interface DadosNovoCertificado {
  empresaId: string;
  tipo: TipoCertificado;
  arquivoRef: string;
  senhaRef: string;
  validadeInicio: string | null;
  validadeFim: string;
}

export interface CertificadosRepositorioPort {
  listarPorEmpresa(empresaId: string): Promise<CertificadoMetadados[]>;
  buscarAtivoPorEmpresa(empresaId: string): Promise<CertificadoMetadados | null>;
  /** Único ponto que teria acesso aos `_ref` -- usado só pela recuperação interna (autenticação Modo B), nunca por um controller. */
  buscarRefsAtivoPorEmpresa(empresaId: string): Promise<{ id: string; arquivoRef: string; senhaRef: string } | null>;
  /** Candidate-set da sincronização SEFAZ (distribuicao-dfe-sefaz) -- só A1 ativo entra, A3 nunca (certificado.ts bloqueia A3 na origem). Não confundir com o certificado próprio da Jota (Modo A, usado só no SERPRO) -- aqui é sempre certificado da própria empresa. */
  listarEmpresasComCertificadoA1Ativo(): Promise<string[]>;
  criar(dados: DadosNovoCertificado): Promise<CertificadoMetadados>;
  marcarStatus(id: string, status: StatusCertificado): Promise<void>;
}

export const CERTIFICADOS_REPOSITORIO = Symbol('CERTIFICADOS_REPOSITORIO');
