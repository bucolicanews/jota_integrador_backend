import { createHash } from 'crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { validarContextoPermitido } from '../dominio/agente-contexto-permitido';
import { AgenteContextoGuardPort } from '../aplicacao/portas/agente-contexto-guard.port';
import { AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO, AgenteContextoPermitidoRepositorioPort } from '../aplicacao/portas/agente-contexto-permitido-repositorio.port';

/**
 * Único lugar do sistema que lê tabela de domínio em nome de um agente. `empresaId` é
 * SEMPRE o filtro aplicado (hardcoded no `.eq()` abaixo), nunca vem de `colunas_permitidas`
 * nem de qualquer outro dado configurável -- isso é o que garante isolamento de tenant
 * mesmo se a allowlist em si estiver certa mas o resto do código tiver bug.
 *
 * Revalida cada entrada de agente_contexto_permitido com validarContextoPermitido() de
 * novo aqui (terceira camada, depois do trigger do banco e do usecase que cadastra) --
 * paranoia deliberada: se um registro antigo ou editado direto no Studio passar das outras
 * duas, ele ainda é descartado em runtime em vez de vazar pro prompt.
 */
@Injectable()
export class AgenteContextoGuardService implements AgenteContextoGuardPort {
  private readonly logger = new Logger(AgenteContextoGuardService.name);

  constructor(
    private readonly supabase: SupabaseService,
    @Inject(AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO) private readonly contextoPermitido: AgenteContextoPermitidoRepositorioPort,
  ) {}

  async montarContexto(agenteId: string, empresaId: string): Promise<{ textoContexto: string; hash: string }> {
    const entradas = await this.contextoPermitido.listarPorAgente(agenteId);
    const blocos: string[] = [];
    const bruto: Record<string, unknown> = {};

    for (const entrada of entradas) {
      try {
        validarContextoPermitido(entrada.tabelaPermitida, entrada.colunasPermitidas);
      } catch (erro) {
        this.logger.error(`Entrada de agente_contexto_permitido (id=${entrada.id}) falhou na revalidação em runtime -- ignorada: ${(erro as Error).message}`);
        continue;
      }

      const colunas = entrada.colunasPermitidas.join(', ');
      const { data, error } = await this.supabase.admin
        .from(entrada.tabelaPermitida)
        .select(colunas)
        .eq('empresa_id', empresaId); // filtro de tenant sempre hardcoded, nunca configurável

      if (error) {
        this.logger.error(`Falha ao ler contexto de "${entrada.tabelaPermitida}" para empresa ${empresaId}: ${error.message}`);
        continue;
      }

      if (!data || data.length === 0) continue;

      bruto[entrada.tabelaPermitida] = data;
      blocos.push(`## ${entrada.tabelaPermitida}\n${JSON.stringify(data, null, 2)}`);
    }

    const textoContexto = blocos.join('\n\n');
    const hash = createHash('sha256').update(JSON.stringify(bruto)).digest('hex');
    return { textoContexto, hash };
  }
}
