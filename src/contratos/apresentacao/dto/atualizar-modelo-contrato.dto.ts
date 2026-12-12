import { IsIn, IsOptional, MinLength } from 'class-validator';

export class AtualizarModeloContratoDto {
  @IsOptional()
  @MinLength(1)
  titulo?: string;

  @IsOptional()
  @MinLength(1)
  conteudoTemplate?: string;

  @IsOptional()
  @IsIn(['html', 'texto'])
  tipoConteudo?: 'html' | 'texto';

  @IsOptional()
  @IsIn(['estruturado', 'texto_livre'])
  cabecalhoModo?: 'estruturado' | 'texto_livre';

  // null limpa o campo (ver AtualizarEmpresaDto.nomeFantasia pro mesmo padrão) -- @IsOptional()
  // pula toda validação subsequente tanto pra undefined (campo intocado) quanto pra null.
  @IsOptional()
  @MinLength(1)
  cabecalhoTitulo?: string | null;

  @IsOptional()
  @MinLength(1)
  cabecalhoTextoLivre?: string | null;

  @IsOptional()
  @IsIn(['estruturado', 'texto_livre'])
  rodapeModo?: 'estruturado' | 'texto_livre';

  @IsOptional()
  @MinLength(1)
  rodapeEndereco?: string | null;

  @IsOptional()
  @MinLength(1)
  rodapeTelefone?: string | null;

  @IsOptional()
  @MinLength(1)
  rodapeTextoLivre?: string | null;
}
