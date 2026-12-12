import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CredenciaisEmpresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../portas/empresas-repositorio.port';

export type DadosCredenciaisEmpresa = Partial<Record<keyof CredenciaisEmpresa, string | null>>;

/**
 * Grava senhas de portais externos (prefeitura/SERPRO/Simples/Sisgat) sempre cifradas --
 * nunca em texto puro no banco (mesma garantia do cofre de certificados, ver
 * docs/SEGURANCA.md §1). O log de auditoria registra só QUAIS campos mudaram, nunca o
 * valor em claro nem o envelope cifrado -- um valor vazio ('' ou null) remove a senha
 * (grava null), undefined deixa o campo intocado (mesmo padrão de AtualizarEmpresaUseCase).
 */
@Injectable()
export class AtualizarCredenciaisEmpresaUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(empresaId: string, dados: DadosCredenciaisEmpresa, executadoPorId: string): Promise<void> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const camposAlterados = Object.keys(dados) as Array<keyof CredenciaisEmpresa>;
    if (camposAlterados.length === 0) {
      return;
    }

    const cifrados: Partial<CredenciaisEmpresa> = {};
    for (const campo of camposAlterados) {
      const valor = dados[campo];
      cifrados[campo] = valor ? this.cofre.cifrar(Buffer.from(valor, 'utf-8')) : null;
    }

    await this.empresasRepositorio.atualizarCredenciaisCifradas(empresaId, cifrados);

    await this.auditoria.registrar({
      usuarioId: executadoPorId,
      contadorId: empresa.contadorId,
      empresaId,
      acao: 'empresa.atualizar_credenciais',
      recurso: 'empresas',
      // Nunca os valores -- só quais campos mudaram (auditoria de "o quê", não "qual senha").
      dadosAntigos: null,
      dadosNovos: { camposAlterados },
    });
  }
}
