import { IsArray, IsString } from 'class-validator';

export class AtualizarModulosLiberadosEmpresaDto {
  @IsArray()
  @IsString({ each: true })
  modulos!: string[];
}
