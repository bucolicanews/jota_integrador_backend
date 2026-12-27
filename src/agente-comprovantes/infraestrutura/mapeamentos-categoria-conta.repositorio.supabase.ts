import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { DadosSalvarMapeamento, MapeamentoCategoriaConta, MapeamentosCategoriaContaRepositorioPort, ResultadoResolucaoConta } from '../aplicacao/portas/mapeamentos-categoria-conta-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  categoria: string;
  conta_id: string;
  palavras_chave: string[];
  criado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'id, empresa_id, categoria, conta_id, palavras_chave, criado_por, atualizado_em';
const CATEGORIA_FALLBACK = 'despesas_a_classificar';

function paraDominio(linha: Linha): MapeamentoCategoriaConta {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    categoria: linha.categoria,
    contaId: linha.conta_id,
    palavrasChave: linha.palavras_chave,
    criadoPor: linha.criado_por,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class MapeamentosCategoriaContaRepositorioSupabase implements MapeamentosCategoriaContaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listarPorEmpresa(empresaId: string): Promise<MapeamentoCategoriaConta[]> {
    const { data, error } = await this.supabase.admin.from('mapeamentos_categoria_conta').select(COLUNAS).eq('empresa_id', empresaId).order('categoria');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async salvar(dados: DadosSalvarMapeamento): Promise<MapeamentoCategoriaConta> {
    const { data, error } = await this.supabase.admin
      .from('mapeamentos_categoria_conta')
      .upsert(
        {
          empresa_id: dados.empresaId,
          categoria: dados.categoria,
          conta_id: dados.contaId,
          palavras_chave: dados.palavrasChave,
          criado_por: dados.criadoPor,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: 'empresa_id,categoria' },
      )
      .select(COLUNAS)
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return paraDominio(data as Linha);
  }

  async remover(id: string, empresaId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('mapeamentos_categoria_conta').delete().eq('id', id).eq('empresa_id', empresaId);
    if (error) throw new InternalServerErrorException(error.message);
  }

  async resolverContaPorCategoria(empresaId: string, categoriaSugerida: string): Promise<ResultadoResolucaoConta> {
    const mapeamentos = await this.listarPorEmpresa(empresaId);
    const categoriaNormalizada = categoriaSugerida.trim().toLowerCase();

    const porCategoriaExata = mapeamentos.find((m) => m.categoria.toLowerCase() === categoriaNormalizada);
    if (porCategoriaExata) return { contaId: porCategoriaExata.contaId, mapeadoAutomaticamente: true };

    const porPalavraChave = mapeamentos.find((m) => m.palavrasChave.some((p) => categoriaNormalizada.includes(p.toLowerCase())));
    if (porPalavraChave) return { contaId: porPalavraChave.contaId, mapeadoAutomaticamente: true };

    const fallback = mapeamentos.find((m) => m.categoria === CATEGORIA_FALLBACK);
    return { contaId: fallback?.contaId ?? null, mapeadoAutomaticamente: false };
  }
}
