import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SaldoInsuficienteError } from '../../creditos/aplicacao/portas/creditos-repositorio.port';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { CreditosContadorRepositorioPort, MovimentoCreditoContador } from '../aplicacao/portas/creditos-contador-repositorio.port';

interface LinhaMovimentoContador {
  id: string;
  contador_id: string;
  tipo_operacao: string;
  quantidade: number;
  saldo_antes: number;
  saldo_depois: number;
  motivo: string | null;
  criado_em: string;
}

@Injectable()
export class CreditosContadorRepositorioSupabase implements CreditosContadorRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obterSaldo(contadorId: string): Promise<number> {
    const { data, error } = await this.supabase.admin
      .from('creditos_saldo_contador')
      .select('saldo_atual')
      .eq('contador_id', contadorId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao obter saldo do contador: ${error.message}`);
    }
    return data?.saldo_atual ?? 0;
  }

  async listarMovimentos(contadorId: string): Promise<MovimentoCreditoContador[]> {
    const { data, error } = await this.supabase.admin
      .from('creditos_movimentos_contador')
      .select('id, contador_id, tipo_operacao, quantidade, saldo_antes, saldo_depois, motivo, criado_em')
      .eq('contador_id', contadorId)
      .order('criado_em', { ascending: false });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar movimentos do contador: ${error.message}`);
    }
    return (data as LinhaMovimentoContador[]).map((linha) => this.mapear(linha));
  }

  async creditar(contadorId: string, quantidade: number, motivo: string): Promise<number> {
    const { data, error } = await this.supabase.admin.rpc('creditar_creditos_contador', {
      p_contador_id: contadorId,
      p_quantidade: quantidade,
      p_motivo: motivo,
    });

    if (error) {
      throw new InternalServerErrorException(`Falha ao creditar contador: ${error.message}`);
    }
    return data as number;
  }

  async debitar(contadorId: string, quantidade: number, motivo: string): Promise<number> {
    const { data, error } = await this.supabase.admin.rpc('debitar_creditos_contador', {
      p_contador_id: contadorId,
      p_quantidade: quantidade,
      p_motivo: motivo,
    });

    if (error) {
      if (error.message.includes('Saldo insuficiente') || error.message.includes('não possui registro de saldo')) {
        throw new SaldoInsuficienteError(error.message);
      }
      throw new InternalServerErrorException(`Falha ao debitar contador: ${error.message}`);
    }
    return data as number;
  }

  private mapear(linha: LinhaMovimentoContador): MovimentoCreditoContador {
    return {
      id: linha.id,
      contadorId: linha.contador_id,
      tipoOperacao: linha.tipo_operacao,
      quantidade: linha.quantidade,
      saldoAntes: linha.saldo_antes,
      saldoDepois: linha.saldo_depois,
      motivo: linha.motivo,
      criadoEm: linha.criado_em,
    };
  }
}
