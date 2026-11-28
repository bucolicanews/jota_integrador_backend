import { BadRequestException, Injectable } from '@nestjs/common';
import { validarCnpj } from '../../../empresas/dominio/empresa';
import { ConsultaCnpjClient, RespostaMinhaReceita } from '../../infraestrutura/consulta-cnpj.client';

/** Relatório completo pro módulo de consulta avulsa -- CPF do sócio já vem mascarado
 * (***XXXXXX**) na própria resposta da Minha Receita, então repassar inteiro não expõe PII crua. */
@Injectable()
export class ConsultarCnpjCompletoUseCase {
  constructor(private readonly client: ConsultaCnpjClient) {}

  async executar(cnpj: string): Promise<RespostaMinhaReceita> {
    const digitos = cnpj.replace(/\D/g, '');
    if (!validarCnpj(digitos)) {
      throw new BadRequestException('CNPJ inválido');
    }
    return this.client.buscarEmpresa(digitos);
  }
}
