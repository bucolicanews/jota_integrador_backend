import { IsIn } from 'class-validator';

export class AnexarDocumentoFuncionarioDto {
  @IsIn(['ctps', 'rg', 'cpf', 'comprovante_residencia', 'contrato', 'outro'])
  tipo!: 'ctps' | 'rg' | 'cpf' | 'comprovante_residencia' | 'contrato' | 'outro';
}
