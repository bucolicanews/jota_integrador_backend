import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { MODULOS_LICENCIAVEIS } from '../../../planos/dominio/plano';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../portas/empresas-repositorio.port';

/** Admin-only -- override aditivo sobre planos.modulos (via assinatura ativa), só tem
 * efeito em empresa tipo='cliente' (ver empresa_tem_modulo, SQL). Nunca substitui o plano,
 * só soma: tirar daqui não revoga o que o plano já concede. */
@Injectable()
export class AtualizarModulosLiberadosEmpresaUseCase {
  constructor(@Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort) {}

  async executar(empresaId: string, modulos: string[]): Promise<Empresa> {
    const invalidos = modulos.filter((m) => !(MODULOS_LICENCIAVEIS as readonly string[]).includes(m));
    if (invalidos.length > 0) {
      throw new BadRequestException(`Módulo(s) inválido(s): ${invalidos.join(', ')}`);
    }

    await this.empresasRepositorio.atualizarModulosLiberados(empresaId, modulos);

    const atualizada = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!atualizada) {
      throw new NotFoundException('Empresa não encontrada após atualização');
    }
    return atualizada;
  }
}
