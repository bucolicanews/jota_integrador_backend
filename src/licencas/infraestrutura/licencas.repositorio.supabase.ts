import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  CicloLicenca,
  DadosAtualizarLicenca,
  DadosNovaLicenca,
  FrequenciaLicenca,
  GeracaoLicenca,
  Licenca,
  LicencaParaProcessar,
  LicencasRepositorioPort,
} from '../aplicacao/portas/licencas-repositorio.port';

interface LinhaLicenca {
  id: string;
  empresa_id: string;
  nome: string;
  descricao: string | null;
  frequencia: FrequenciaLicenca;
  intervalo_dias: number | null;
  proximo_vencimento: string;
  dias_antecedencia_alerta: number;
  quadro_id: string;
  coluna_inicial_id: string;
  ativo: boolean;
  criado_por: string;
  criado_em: string;
}

interface LinhaLicencaComEmpresa extends LinhaLicenca {
  empresas: { tipo: 'cliente' | 'interna_contador' | 'interna_plataforma'; contador_id: string };
}

interface LinhaGeracao {
  id: string;
  licenca_id: string;
  tarefa_id: string;
  vencimento_referente: string;
  gerado_em: string;
}

const COLUNAS_LICENCA =
  'id, empresa_id, nome, descricao, frequencia, intervalo_dias, proximo_vencimento, dias_antecedencia_alerta, quadro_id, coluna_inicial_id, ativo, criado_por, criado_em';
const COLUNAS_GERACAO = 'id, licenca_id, tarefa_id, vencimento_referente, gerado_em';

@Injectable()
export class LicencasRepositorioSupabase implements LicencasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaLicenca): Promise<Licenca> {
    const { data, error } = await this.supabase.admin
      .from('licencas')
      .insert({
        empresa_id: dados.empresaId,
        nome: dados.nome,
        descricao: dados.descricao,
        frequencia: dados.frequencia,
        intervalo_dias: dados.intervaloDias,
        proximo_vencimento: dados.proximoVencimento,
        dias_antecedencia_alerta: dados.diasAntecedenciaAlerta,
        quadro_id: dados.quadroId,
        coluna_inicial_id: dados.colunaInicialId,
        criado_por: dados.criadoPor,
      })
      .select(COLUNAS_LICENCA)
      .single();
    if (error) throw new InternalServerErrorException(`Falha ao criar licença: ${error.message}`);
    return this.mapear(data as LinhaLicenca);
  }

  async listarPorEmpresa(empresaId: string): Promise<Licenca[]> {
    const { data, error } = await this.supabase.admin
      .from('licencas')
      .select(COLUNAS_LICENCA)
      .eq('empresa_id', empresaId)
      .eq('ativo', true)
      .order('proximo_vencimento');
    if (error) throw new InternalServerErrorException(`Falha ao listar licenças: ${error.message}`);
    return (data as LinhaLicenca[]).map((linha) => this.mapear(linha));
  }

  async obterPorId(id: string): Promise<Licenca | null> {
    const { data, error } = await this.supabase.admin.from('licencas').select(COLUNAS_LICENCA).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar licença: ${error.message}`);
    return data ? this.mapear(data as LinhaLicenca) : null;
  }

  async atualizar(id: string, dados: DadosAtualizarLicenca): Promise<void> {
    const campos: Record<string, unknown> = {};
    if (dados.nome !== undefined) campos.nome = dados.nome;
    if (dados.descricao !== undefined) campos.descricao = dados.descricao;
    if (dados.frequencia !== undefined) campos.frequencia = dados.frequencia;
    if (dados.intervaloDias !== undefined) campos.intervalo_dias = dados.intervaloDias;
    if (dados.diasAntecedenciaAlerta !== undefined) campos.dias_antecedencia_alerta = dados.diasAntecedenciaAlerta;
    if (dados.quadroId !== undefined) campos.quadro_id = dados.quadroId;
    if (dados.colunaInicialId !== undefined) campos.coluna_inicial_id = dados.colunaInicialId;

    const { error } = await this.supabase.admin.from('licencas').update(campos).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar licença: ${error.message}`);
  }

  async desativar(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('licencas').update({ ativo: false }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao desativar licença: ${error.message}`);
  }

  async listarParaProcessar(): Promise<LicencaParaProcessar[]> {
    // Sem filtro de data aqui -- dias_antecedencia_alerta varia por linha, o cron decide
    // janela por janela (poucas centenas de licenças no máximo, não compensa SQL dinâmico).
    const { data, error } = await this.supabase.admin
      .from('licencas')
      .select(`${COLUNAS_LICENCA}, empresas!inner(tipo, contador_id)`)
      .eq('ativo', true);
    if (error) throw new InternalServerErrorException(`Falha ao listar licenças pra processar: ${error.message}`);
    return (data as unknown as LinhaLicencaComEmpresa[]).map((linha) => ({
      ...this.mapear(linha),
      empresaTipo: linha.empresas.tipo,
      empresaContadorId: linha.empresas.contador_id,
    }));
  }

  async avancarVencimento(id: string, novoVencimento: string): Promise<void> {
    const { error } = await this.supabase.admin.from('licencas').update({ proximo_vencimento: novoVencimento }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao avançar vencimento da licença: ${error.message}`);
  }

  async obterGeracao(licencaId: string, vencimentoReferente: string): Promise<GeracaoLicenca | null> {
    const { data, error } = await this.supabase.admin
      .from('licencas_geracoes')
      .select(COLUNAS_GERACAO)
      .eq('licenca_id', licencaId)
      .eq('vencimento_referente', vencimentoReferente)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar geração: ${error.message}`);
    return data ? this.mapearGeracao(data as LinhaGeracao) : null;
  }

  async registrarGeracao(licencaId: string, tarefaId: string, vencimentoReferente: string): Promise<void> {
    const { error } = await this.supabase.admin
      .from('licencas_geracoes')
      .insert({ licenca_id: licencaId, tarefa_id: tarefaId, vencimento_referente: vencimentoReferente });
    if (error) throw new InternalServerErrorException(`Falha ao registrar geração: ${error.message}`);
  }

  async listarGeracoes(licencaId: string): Promise<GeracaoLicenca[]> {
    const { data, error } = await this.supabase.admin
      .from('licencas_geracoes')
      .select(COLUNAS_GERACAO)
      .eq('licenca_id', licencaId)
      .order('vencimento_referente', { ascending: false });
    if (error) throw new InternalServerErrorException(`Falha ao listar gerações: ${error.message}`);
    return (data as LinhaGeracao[]).map((linha) => this.mapearGeracao(linha));
  }

  /**
   * 3 passos em vez de embed aninhado de 2 níveis (licencas_geracoes -> tarefas ->
   * colunas_tarefas) -- mesmo raciocínio de listarParaProcessar: poucas centenas de
   * ciclos no máximo por empresa, não compensa arriscar sintaxe de embed profunda do
   * PostgREST que esta base ainda não usa em nenhum outro lugar.
   */
  async listarCiclosPorEmpresa(empresaId: string): Promise<CicloLicenca[]> {
    const { data: geracoes, error: erroGeracoes } = await this.supabase.admin
      .from('licencas_geracoes')
      .select('licenca_id, vencimento_referente, tarefa_id, licencas!inner(empresa_id)')
      .eq('licencas.empresa_id', empresaId);
    if (erroGeracoes) throw new InternalServerErrorException(`Falha ao listar ciclos de licenças: ${erroGeracoes.message}`);
    const linhasGeracao = (geracoes as unknown as { licenca_id: string; vencimento_referente: string; tarefa_id: string }[]) ?? [];
    if (linhasGeracao.length === 0) return [];

    const tarefaIds = [...new Set(linhasGeracao.map((linha) => linha.tarefa_id))];
    const { data: tarefas, error: erroTarefas } = await this.supabase.admin.from('tarefas').select('id, coluna_id').in('id', tarefaIds);
    if (erroTarefas) throw new InternalServerErrorException(`Falha ao buscar tarefas dos ciclos: ${erroTarefas.message}`);
    const colunaIdPorTarefa = new Map((tarefas as { id: string; coluna_id: string }[]).map((t) => [t.id, t.coluna_id]));

    const colunaIds = [...new Set([...colunaIdPorTarefa.values()])];
    const { data: colunas, error: erroColunas } = await this.supabase.admin.from('colunas_tarefas').select('id, eh_final').in('id', colunaIds);
    if (erroColunas) throw new InternalServerErrorException(`Falha ao buscar colunas dos ciclos: ${erroColunas.message}`);
    const ehFinalPorColuna = new Map((colunas as { id: string; eh_final: boolean }[]).map((c) => [c.id, c.eh_final]));

    return linhasGeracao.map((linha) => {
      const colunaId = colunaIdPorTarefa.get(linha.tarefa_id);
      return {
        licencaId: linha.licenca_id,
        vencimentoReferente: linha.vencimento_referente,
        ehFinal: colunaId ? (ehFinalPorColuna.get(colunaId) ?? false) : false,
      };
    });
  }

  async jaAlertou(licencaId: string, vencimentoReferente: string): Promise<boolean> {
    const { data, error } = await this.supabase.admin
      .from('licencas_alertas_enviados')
      .select('id')
      .eq('licenca_id', licencaId)
      .eq('vencimento_referente', vencimentoReferente)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao checar alerta enviado: ${error.message}`);
    return data !== null;
  }

  async registrarAlertaEnviado(licencaId: string, vencimentoReferente: string): Promise<void> {
    const { error } = await this.supabase.admin
      .from('licencas_alertas_enviados')
      .insert({ licenca_id: licencaId, vencimento_referente: vencimentoReferente });
    if (error) throw new InternalServerErrorException(`Falha ao registrar alerta enviado: ${error.message}`);
  }

  private mapear(linha: LinhaLicenca): Licenca {
    return {
      id: linha.id,
      empresaId: linha.empresa_id,
      nome: linha.nome,
      descricao: linha.descricao,
      frequencia: linha.frequencia,
      intervaloDias: linha.intervalo_dias,
      proximoVencimento: linha.proximo_vencimento,
      diasAntecedenciaAlerta: linha.dias_antecedencia_alerta,
      quadroId: linha.quadro_id,
      colunaInicialId: linha.coluna_inicial_id,
      ativo: linha.ativo,
      criadoPor: linha.criado_por,
      criadoEm: linha.criado_em,
    };
  }

  private mapearGeracao(linha: LinhaGeracao): GeracaoLicenca {
    return {
      id: linha.id,
      licencaId: linha.licenca_id,
      tarefaId: linha.tarefa_id,
      vencimentoReferente: linha.vencimento_referente,
      geradoEm: linha.gerado_em,
    };
  }
}
