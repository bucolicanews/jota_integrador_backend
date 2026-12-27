import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class ReclassificarComprovanteDto {
  @IsUUID()
  contaDebitoId!: string;

  @IsOptional()
  @IsBoolean()
  salvarMapeamento?: boolean;
}
