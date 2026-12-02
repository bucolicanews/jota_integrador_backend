import { Inject, Injectable } from '@nestjs/common';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';

/**
 * Lista o histórico já salvo de um dos 6 serviços de gap (CONSULTIMADECREC14,
 * GERARDASCODBARRA22, ATUBENEFICIO23, DIVIDAATIVA24, COMPARRECADACAO72,
 * CONTACONSDOCARRPG73) -- nunca chama o SERPRO, zero custo de crédito. Resolve
 * qualquer campo "*Ref" (storage path) pra signed URL fresca na hora da leitura (nunca
 * persistida, expira em 300s).
 */
@Injectable()
export class ListarHistoricoConsultasUseCase {
  constructor(
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
  ) {}

  async executar(empresaId: string, idServico: string): Promise<RegistroHistoricoConsulta[]> {
    const registros = await this.historico.listar(empresaId, idServico);
    return Promise.all(registros.map(async (registro: RegistroHistoricoConsulta) => ({ ...registro, resultado: await this.storage.resolverRefs(registro.resultado) })));
  }
}
