import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsString, Matches, ValidateNested } from 'class-validator';

export class InfoBeneficioMeiDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'periodoApuracao deve estar no formato AAAAMM' })
  periodoApuracao!: string;

  @IsBoolean()
  indicadorBeneficio!: boolean;
}

export class AtualizarBeneficioMeiDto {
  @IsString()
  @Matches(/^\d{4}$/, { message: 'anoCalendario deve estar no formato AAAA' })
  anoCalendario!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InfoBeneficioMeiDto)
  infoBeneficio!: InfoBeneficioMeiDto[];
}
