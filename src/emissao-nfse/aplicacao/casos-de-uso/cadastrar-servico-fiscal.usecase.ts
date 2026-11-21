import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { DadosNovoServicoFiscal, EmpresaServicoFiscal } from '../../dominio/empresa-servico-fiscal';
import {
  EMPRESA_SERVICOS_FISCAIS_REPOSITORIO,
  EmpresaServicosFiscaisRepositorioPort,
} from '../portas/empresa-servicos-fiscais-repositorio.port';

@Injectable()
export class CadastrarServicoFiscalUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(EMPRESA_SERVICOS_FISCAIS_REPOSITORIO)
    private readonly repositorio: EmpresaServicosFiscaisRepositorioPort,
  ) {}

  async executar(dados: DadosNovoServicoFiscal): Promise<EmpresaServicoFiscal> {
    const empresa = await this.empresasRepositorio.buscarPorId(dados.empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    // Gate da v1 de emissão de NFS-e (decisão do usuário): só Modo B. Modo A (procuração
    // SERPRO) fica de fora até confirmar se a procuração Integra Contador cobre o ADN.
    if (empresa.modoAcessoSerpro !== 'certificado_proprio') {
      throw new BadRequestException(
        'Emissão de NFS-e na v1 exige empresa em Modo B (certificado próprio) -- Modo A (procuração) não suportado ainda',
      );
    }
    if (!empresa.inscricaoMunicipal || !empresa.codigoMunicipio) {
      throw new BadRequestException(
        'Cadastre inscrição municipal e código do município da empresa antes de cadastrar serviço fiscal',
      );
    }

    return this.repositorio.criar(dados);
  }
}
