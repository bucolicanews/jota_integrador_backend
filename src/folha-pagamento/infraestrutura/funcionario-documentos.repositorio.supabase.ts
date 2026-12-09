import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosNovoDocumentoFuncionario,
  DocumentoFuncionario,
  FuncionarioDocumentosRepositorioPort,
  TipoDocumentoFuncionario,
} from '../aplicacao/portas/funcionario-documentos-repositorio.port';

interface LinhaDocumentoFuncionario {
  id: string;
  funcionario_id: string;
  tipo: TipoDocumentoFuncionario;
  nome_arquivo: string;
  r2_key: string;
  tamanho_bytes: number | null;
  ativo: boolean;
  criado_em: string;
}

const COLUNAS = 'id, funcionario_id, tipo, nome_arquivo, r2_key, tamanho_bytes, ativo, criado_em';

function mapear(linha: LinhaDocumentoFuncionario): DocumentoFuncionario {
  return {
    id: linha.id,
    funcionarioId: linha.funcionario_id,
    tipo: linha.tipo,
    nomeArquivo: linha.nome_arquivo,
    r2Key: linha.r2_key,
    tamanhoBytes: linha.tamanho_bytes,
    ativo: linha.ativo,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class FuncionarioDocumentosRepositorioSupabase implements FuncionarioDocumentosRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovoDocumentoFuncionario): Promise<DocumentoFuncionario> {
    const { data, error } = await this.supabase.admin
      .from('funcionario_documentos')
      .insert({
        funcionario_id: dados.funcionarioId,
        tipo: dados.tipo,
        nome_arquivo: dados.nomeArquivo,
        r2_key: dados.r2Key,
        tamanho_bytes: dados.tamanhoBytes,
        criado_por: dados.criadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar documento do funcionário: ${error?.message}`);
    return mapear(data as LinhaDocumentoFuncionario);
  }

  async buscarPorId(id: string, funcionarioId: string): Promise<DocumentoFuncionario | null> {
    const { data, error } = await this.supabase.admin
      .from('funcionario_documentos')
      .select(COLUNAS)
      .eq('id', id)
      .eq('funcionario_id', funcionarioId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar documento do funcionário: ${error.message}`);
    return data ? mapear(data as LinhaDocumentoFuncionario) : null;
  }

  async listarPorFuncionario(funcionarioId: string): Promise<DocumentoFuncionario[]> {
    const { data, error } = await this.supabase.admin
      .from('funcionario_documentos')
      .select(COLUNAS)
      .eq('funcionario_id', funcionarioId)
      .eq('ativo', true)
      .order('criado_em', { ascending: false });

    if (error) throw new InternalServerErrorException(`Falha ao listar documentos do funcionário: ${error.message}`);
    return (data as LinhaDocumentoFuncionario[]).map(mapear);
  }

  async marcarAtivo(id: string, ativo: boolean): Promise<void> {
    const { error } = await this.supabase.admin.from('funcionario_documentos').update({ ativo }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status do documento: ${error.message}`);
  }
}
