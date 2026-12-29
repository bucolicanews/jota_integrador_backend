import { IsIn, IsOptional, IsString } from 'class-validator';
import { TipoFonte } from '../../dominio/agente-fonte';

export class CadastrarFonteDto {
  @IsIn(['url_monitorada', 'documento', 'mcp', 'skill'])
  tipo!: TipoFonte;

  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsString()
  conteudoRef?: string;
}
