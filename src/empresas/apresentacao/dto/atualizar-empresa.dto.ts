import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import {
  REGIMES_APURACAO_SIMPLES_NACIONAL,
  REGIMES_ESPECIAIS_TRIBUTACAO,
  REGIMES_TRIBUTARIOS,
  RegimeApuracaoSimplesNacional,
  RegimeEspecialTributacao,
  RegimeTributario,
  TipoPessoaEmpresa,
} from '../../dominio/empresa';

export class AtualizarEmpresaDto {
  @IsOptional()
  @MinLength(2)
  @MaxLength(200)
  razaoSocial?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nomeFantasia?: string | null;

  // Só informativo (dados cadastrais) -- diferente do e-mail de login. null/'' limpa o campo.
  @IsOptional()
  @ValidateIf((o) => o.email)
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsIn(REGIMES_TRIBUTARIOS)
  regimeTributario?: RegimeTributario | null;

  // Só aceito de verdade quando a empresa já é tipo='interna_contador' -- usecase rejeita
  // senão (empresa-cliente é sempre jurídica, ver validarDocumentoEmpresa).
  @IsOptional()
  @IsIn(['fisica', 'juridica'])
  tipoPessoa?: TipoPessoaEmpresa;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  crc?: string | null;

  // "Simples Híbrido" -- só tem efeito quando regimeTributario='simples_nacional'
  // (validado no usecase, não aqui -- o DTO não sabe o regime atual da empresa).
  @IsOptional()
  @IsBoolean()
  apuracaoIbsCbsHibrida?: boolean;

  // Dados fiscais exigidos pra emissão de NFS-e (módulo emissao-nfse) -- opcionais aqui
  // porque nem toda empresa emite NFS-e, gate real fica no usecase de emissão.
  @IsOptional()
  @IsString()
  @MaxLength(30)
  inscricaoMunicipal?: string | null;

  // Código IBGE do município, sempre 7 dígitos (padrão usado em infNFSe/@Id e no DPS).
  @IsOptional()
  @Matches(/^\d{7}$/, { message: 'codigoMunicipio deve ter 7 dígitos (código IBGE)' })
  codigoMunicipio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  cnaePrincipal?: string | null;

  // DPS/infDPS/prest/regTrib/regEspTrib -- catálogo fechado do XSD oficial (ver dominio/empresa.ts).
  @IsOptional()
  @IsIn(REGIMES_ESPECIAIS_TRIBUTACAO)
  regimeEspecialTributacao?: RegimeEspecialTributacao | null;

  // DPS/infDPS/prest/regTrib/regApTribSN -- só se aplica dentro do Simples Nacional, validação de
  // compatibilidade com regimeTributario fica pro usecase (DTO não sabe o regime atual da empresa).
  @IsOptional()
  @IsIn(REGIMES_APURACAO_SIMPLES_NACIONAL)
  regimeApuracaoSimplesNacional?: RegimeApuracaoSimplesNacional | null;

  // Endereço cadastral -- usado nas tags EMPRESA_* de contrato/documento societário
  // (ver resolverDadosEmpresaParaTags, contratos/dominio/contrato.ts).
  @IsOptional() @IsString() @MaxLength(10) cep?: string | null;
  @IsOptional() @IsString() @MaxLength(200) endereco?: string | null;
  @IsOptional() @IsString() @MaxLength(20) numero?: string | null;
  @IsOptional() @IsString() @MaxLength(100) complemento?: string | null;
  @IsOptional() @IsString() @MaxLength(100) bairro?: string | null;
  @IsOptional() @IsString() @MaxLength(100) cidade?: string | null;
  @IsOptional() @IsString() @MaxLength(2) estado?: string | null;
}
