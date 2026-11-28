import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';

/** Schema da API pública Minha Receita (https://docs.minhareceita.org/) -- dado aberto da
 * Receita Federal, sem auth/custo. Confirmado contra o endpoint real em 2026-11-28
 * (GET https://minhareceita.org/{cnpj}). */
export interface RespostaMinhaReceita {
  cnpj: string;
  identificador_matriz_filial: number;
  descricao_identificador_matriz_filial: string;
  razao_social: string;
  nome_fantasia: string | null;
  situacao_cadastral: number;
  descricao_situacao_cadastral: string;
  data_situacao_cadastral: string | null;
  motivo_situacao_cadastral: number;
  descricao_motivo_situacao_cadastral: string | null;
  situacao_especial: string | null;
  data_situacao_especial: string | null;
  data_inicio_atividade: string | null;
  codigo_natureza_juridica: number;
  natureza_juridica: string;
  codigo_porte: number | null;
  porte: string | null;
  capital_social: number | null;
  opcao_pelo_simples: boolean | null;
  data_opcao_pelo_simples: string | null;
  data_exclusao_do_simples: string | null;
  opcao_pelo_mei: boolean | null;
  data_opcao_pelo_mei: string | null;
  data_exclusao_do_mei: string | null;
  cnae_fiscal: number;
  cnae_fiscal_descricao: string;
  cnaes_secundarios: { codigo: number; descricao: string }[];
  logradouro: string | null;
  descricao_tipo_de_logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
  uf: string | null;
  municipio: string | null;
  codigo_municipio: number | null;
  codigo_municipio_ibge: number | null;
  ddd_telefone_1: string | null;
  ddd_telefone_2: string | null;
  ddd_fax: string | null;
  email: string | null;
  ente_federativo_responsavel: string | null;
  qualificacao_do_responsavel: number | null;
  qsa: {
    nome_socio: string;
    cnpj_cpf_do_socio: string;
    qualificacao_socio: string;
    codigo_qualificacao_socio: number;
    data_entrada_sociedade: string | null;
    identificador_de_socio: number;
    faixa_etaria: string | null;
    nome_representante_legal: string | null;
    qualificacao_representante_legal: string | null;
  }[];
  regime_tributario: {
    ano: number;
    forma_de_tributacao: string;
    quantidade_de_escrituracoes: number;
    cnpj_da_scp: string | null;
  }[];
}

@Injectable()
export class ConsultaCnpjClient {
  async buscarEmpresa(cnpj: string): Promise<RespostaMinhaReceita> {
    const resposta = await fetch(`https://minhareceita.org/${cnpj}`, {
      headers: { Accept: 'application/json' },
    });

    if (resposta.status === 404) {
      throw new NotFoundException('CNPJ não encontrado na Receita Federal');
    }
    if (!resposta.ok) {
      throw new InternalServerErrorException(`Falha ao consultar CNPJ na Minha Receita (HTTP ${resposta.status})`);
    }
    return (await resposta.json()) as RespostaMinhaReceita;
  }
}
