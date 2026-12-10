import { IsArray, IsDateString, IsEmail, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

const DIAS_SEMANA_VALIDOS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

export class CriarFuncionarioDto {
  @IsUUID()
  @IsOptional()
  usuarioId?: string | null;

  @IsString()
  @MinLength(1)
  nome!: string;

  @IsString()
  cpf!: string;

  @IsOptional()
  @IsString()
  pis?: string | null;

  @IsOptional()
  @IsString()
  cargo?: string | null;

  @IsOptional()
  @IsIn(['empregado', 'domestico', 'avulso', 'contribuinte_individual', 'trabalhador_rural'])
  categoriaEsocial?: string | null;

  @IsNumber()
  @Min(0.01)
  salarioBase!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  qtdeDependentes?: number;

  @IsDateString()
  dataAdmissao!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cargaHorariaSemanal?: number | null;

  @IsOptional()
  @IsIn(['6x1', '5x2', '12x36', 'outra'])
  tipoEscala?: string | null;

  @IsOptional()
  @IsArray()
  @IsIn(DIAS_SEMANA_VALIDOS, { each: true })
  diasFolgaFixos?: string[] | null;

  @IsOptional()
  @IsString()
  cbo?: string | null;

  @IsOptional()
  @IsString()
  grauInstrucao?: string | null;

  @IsOptional()
  @IsString()
  nacionalidade?: string | null;

  @IsOptional()
  @IsString()
  racaCor?: string | null;

  @IsOptional()
  @IsString()
  ctpsNumero?: string | null;

  @IsOptional()
  @IsString()
  ctpsSerie?: string | null;

  @IsOptional()
  @IsString()
  ctpsUf?: string | null;

  @IsOptional()
  @IsString()
  tipoAdmissao?: string | null;

  @IsOptional()
  @IsString()
  enderecoCep?: string | null;

  @IsOptional()
  @IsString()
  enderecoLogradouro?: string | null;

  @IsOptional()
  @IsString()
  enderecoNumero?: string | null;

  @IsOptional()
  @IsString()
  enderecoComplemento?: string | null;

  @IsOptional()
  @IsString()
  enderecoBairro?: string | null;

  @IsOptional()
  @IsString()
  enderecoMunicipioCodigoIbge?: string | null;

  @IsOptional()
  @IsString()
  enderecoUf?: string | null;

  // Acesso ao sistema é opcional e decidido aqui mesmo, na ficha -- nunca cadastro
  // separado de usuário. Os dois juntos (nem um, nem outro) viram login+folha de ponto via
  // CriarFuncionarioComAcessoUseCase; informar só um dos dois é erro de uso (ver usecase).
  @IsOptional()
  @IsEmail()
  acessoEmail?: string | null;

  // Nome de qualquer linha de `papeis` (de sistema ou customizado pela própria empresa) --
  // dinâmico desde 2026-11-08, mesmo princípio de CriarUsuarioDto.papel, sem @IsIn fechado.
  @IsOptional()
  @MinLength(1)
  acessoPapel?: string | null;
}
