import { ArrayMinSize, IsArray, IsString, Matches } from 'class-validator';

export class ConfigurarContextoPermitidoDto {
  @IsString()
  @Matches(/^[a-z_]+$/, { message: 'tabelaPermitida só pode ter letras minúsculas e underscore' })
  tabelaPermitida!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(/^[a-z_]+$/, { each: true, message: 'cada coluna só pode ter letras minúsculas e underscore' })
  colunasPermitidas!: string[];
}
