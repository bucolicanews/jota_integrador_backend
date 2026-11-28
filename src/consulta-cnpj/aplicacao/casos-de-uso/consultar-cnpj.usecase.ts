import { BadRequestException, Injectable } from '@nestjs/common';
import { validarCnpj } from '../../../empresas/dominio/empresa';
import { ConsultaCnpjClient } from '../../infraestrutura/consulta-cnpj.client';

export interface DadosCnpj {
  razaoSocial: string;
  nomeFantasia: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  telefone: string | null;
  situacaoCadastral: string | null;
}

@Injectable()
export class ConsultarCnpjUseCase {
  constructor(private readonly client: ConsultaCnpjClient) {}

  async executar(cnpj: string): Promise<DadosCnpj> {
    const digitos = cnpj.replace(/\D/g, '');
    if (!validarCnpj(digitos)) {
      throw new BadRequestException('CNPJ inválido');
    }

    // Só os campos públicos de cadastro -- nunca repassar QSA (sócios, PII) pro frontend,
    // essas 3 telas (empresa/cliente/fornecedor) não precisam disso. QSA completo só sai
    // pelo ConsultarCnpjCompletoUseCase (módulo de relatório, sob demanda explícita).
    const dados = await this.client.buscarEmpresa(digitos);

    return {
      razaoSocial: dados.razao_social,
      nomeFantasia: dados.nome_fantasia || null,
      cep: dados.cep || null,
      logradouro: dados.logradouro || null,
      numero: dados.numero || null,
      complemento: dados.complemento || null,
      bairro: dados.bairro || null,
      cidade: dados.municipio || null,
      estado: dados.uf || null,
      telefone: dados.ddd_telefone_1 || null,
      situacaoCadastral: dados.descricao_situacao_cadastral ?? null,
    };
  }
}
