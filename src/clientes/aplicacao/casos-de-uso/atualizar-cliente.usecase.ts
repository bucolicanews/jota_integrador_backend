import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { validarDocumentoSePresente, validarSocioSePessoaJuridica } from '../../dominio/cliente';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort, DadosCliente } from '../portas/clientes-repositorio.port';

@Injectable()
export class AtualizarClienteUseCase {
  constructor(@Inject(CLIENTES_REPOSITORIO) private readonly repositorio: ClientesRepositorioPort) {}

  async executar(id: string, empresaId: string, dados: Partial<DadosCliente>): Promise<void> {
    const cliente = await this.repositorio.obterPorId(id);
    if (!cliente || cliente.empresaId !== empresaId) {
      throw new NotFoundException('Cliente não encontrado');
    }
    if (dados.documento !== undefined && !validarDocumentoSePresente(dados.documento)) {
      throw new BadRequestException('CPF/CNPJ inválido');
    }

    const tipoPessoaResultante = dados.tipoPessoa ?? cliente.tipoPessoa;
    const socioNomeResultante = dados.socioNome !== undefined ? dados.socioNome : cliente.socioNome;
    const socioDocumentoResultante = dados.socioDocumento !== undefined ? dados.socioDocumento : cliente.socioDocumento;
    if (
      (dados.tipoPessoa !== undefined || dados.socioNome !== undefined || dados.socioDocumento !== undefined) &&
      !validarSocioSePessoaJuridica(tipoPessoaResultante, socioNomeResultante, socioDocumentoResultante)
    ) {
      throw new BadRequestException('Cliente pessoa jurídica exige nome e CPF do sócio administrador');
    }

    await this.repositorio.atualizar(id, dados);
  }
}
