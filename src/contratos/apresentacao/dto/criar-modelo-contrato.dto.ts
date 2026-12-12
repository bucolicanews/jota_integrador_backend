import { IsIn, IsOptional, MinLength } from 'class-validator';

export class CriarModeloContratoDto {
  @MinLength(1)
  titulo!: string;

  @MinLength(1)
  conteudoTemplate!: string;

  @IsIn(['html', 'texto'])
  tipoConteudo!: 'html' | 'texto';

  @IsOptional()
  @IsIn(['estruturado', 'texto_livre'])
  cabecalhoModo?: 'estruturado' | 'texto_livre';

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
