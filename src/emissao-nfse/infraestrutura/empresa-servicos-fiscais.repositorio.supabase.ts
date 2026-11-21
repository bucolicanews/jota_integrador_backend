import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { DadosNovoServicoFiscal, EmpresaServicoFiscal } from '../dominio/empresa-servico-fiscal';
import { EmpresaServicosFiscaisRepositorioPort } from '../aplicacao/portas/empresa-servicos-fiscais-repositorio.port';

interface LinhaEmpresaServicoFiscal {
  id: string;
  empresa_id: string;
  codigo_tributacao_nacional: string;
  descricao: string;
  aliquota_iss: number;
  ativo: boolean;
  criado_em: string;
}

const COLUNAS_SELECT = 'id, empresa_id, codigo_tributacao_nacional, descricao, aliquota_iss, ativo, criado_em';

@Injectable()
export class EmpresaServicosFiscaisRepositorioSupabase implements EmpresaServicosFiscaisRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovoServicoFiscal): Promise<EmpresaServicoFiscal> {
    const { data, error } = await this.supabase.admin
      .from('empresa_servicos_fiscais')
      .insert({
        empresa_id: dados.empresaId,
        codigo_tributacao_nacional: dados.codigoTributacaoNacional,
        descricao: dados.descricao,
        aliquota_iss: dados.aliquotaIss,
      })
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao cadastrar serviço fiscal: ${error?.message}`);
    }
    return this.mapear(data as LinhaEmpresaServicoFiscal);
  }

  async buscarPorCodigo(empresaId: string, codigoTributacaoNacional: string): Promise<EmpresaServicoFiscal | null> {
    const { data, error } = await this.supabase.admin
      .from('empresa_servicos_fiscais')
      .select(COLUNAS_SELECT)
      .eq('empresa_id', empresaId)
      .eq('codigo_tributacao_nacional', codigoTributacaoNacional)
      .eq('ativo', true)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar serviço fiscal: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaEmpresaServicoFiscal) : null;
  }

  async listarPorEmpresa(empresaId: string): Promise<EmpresaServicoFiscal[]> {
    const { data, error } = await this.supabase.admin
      .from('empresa_servicos_fiscais')
      .select(COLUNAS_SELECT)
      .eq('empresa_id', empresaId)
      .eq('ativo', true)
      .order('criado_em', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar serviços fiscais: ${error.message}`);
    }
    return (data as LinhaEmpresaServicoFiscal[]).map((linha) => this.mapear(linha));
  }

  private mapear(linha: LinhaEmpresaServicoFiscal): EmpresaServicoFiscal {
    return {
      id: linha.id,
      empresaId: linha.empresa_id,
      codigoTributacaoNacional: linha.codigo_tributacao_nacional,
      descricao: linha.descricao,
      aliquotaIss: linha.aliquota_iss,
      ativo: linha.ativo,
      criadoEm: linha.criado_em,
    };
  }
}
