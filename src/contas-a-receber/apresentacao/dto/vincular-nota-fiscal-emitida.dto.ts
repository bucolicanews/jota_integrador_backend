import { IsUUID } from 'class-validator';

export class VincularNotaFiscalEmitidaDto {
  @IsUUID()
  notaFiscalEmitidaId: string;
}
