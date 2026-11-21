import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CancelarNfseDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  motivo: string;
}
