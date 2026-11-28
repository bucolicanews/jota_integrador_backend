import { Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CadastrarServicoFiscalUseCase } from '../aplicacao/casos-de-uso/cadastrar-servico-fiscal.usecase';
import { ListarServicosFiscaisUseCase } from '../aplicacao/casos-de-uso/listar-servicos-fiscais.usecase';
import { EmpresaServicoFiscal } from '../dominio/empresa-servico-fiscal';
import { CadastrarServicoFiscalDto } from './dto/cadastrar-servico-fiscal.dto';

@Controller('empresas/:empresaId/servicos-fiscais')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class EmpresaServicosFiscaisController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly cadastrarServicoFiscal: CadastrarServicoFiscalUseCase,
    private readonly listarServicosFiscais: ListarServicosFiscaisUseCase,
  ) {}

  @Get()
  @ExigirPermissao('nfse_emissao:visualizar')
  async listarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<EmpresaServicoFiscal[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarServicosFiscais.executar(empresaId);
  }

  @Post()
  @ExigirPermissao('nfse_emissao:criar')
  async cadastrarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CadastrarServicoFiscalDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<EmpresaServicoFiscal> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.cadastrarServicoFiscal.executar({
      empresaId,
      codigoTributacaoNacional: dto.codigoTributacaoNacional,
      descricao: dto.descricao,
      aliquotaIss: dto.aliquotaIss,
      tribIssqn: dto.tribIssqn ?? '1',
      tipoImunidadeIssqn: dto.tribIssqn === '2' ? dto.tipoImunidadeIssqn ?? null : null,
      tipoRetencaoIssqn: dto.tipoRetencaoIssqn ?? '1',
    });
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    return empresa;
  }

  private exigirPosse(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (usuarioAtual.papel === Papel.SUPER_ADMIN) return;
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehDaPropriaEmpresa = usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id;
    if (!ehContadorDono && !ehDaPropriaEmpresa) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
