import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { validarDocumentoSePresente, validarSocioSePessoaJuridica } from '../../dominio/cliente';
import { CLIENTES_REPOSITORIO, Cliente, ClientesRepositorioPort, DadosCliente } from '../portas/clientes-repositorio.port';

@Injectable()
export class CriarClienteUseCase {
  constructor(@Inject(CLIENTES_REPOSITORIO) private readonly repositorio: ClientesRepositorioPort) {}

  async executar(dados: DadosCliente): Promise<Cliente> {
    if (!validarDocumentoSePresente(dados.documento)) {
      throw new BadRequestException('CPF/CNPJ inválido');
    }
    const tipoPessoa = dados.tipoPessoa ?? 'juridica';
    if (!validarSocioSePessoaJuridica(tipoPessoa, dados.socioNome, dados.socioDocumento)) {
      throw new BadRequestException('Cliente pessoa jurídica exige nome e CPF do sócio administrador');
    }
    return this.repositorio.criar({ ...dados, tipoPessoa });
  }
}
