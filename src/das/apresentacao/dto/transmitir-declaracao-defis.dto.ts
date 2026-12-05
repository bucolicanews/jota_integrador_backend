import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsNumber, IsObject, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';

/**
 * Formato dos campos "dados" conforme a doc oficial (apicenter.estaleiro.serpro.gov.br/
 * .../integra-sn/defis/servicos/entregar_entrada/, consultada 2026-12-04/05) -- TRANSDECLARACAO141.
 * Payload bem maior que o da DASN-SIMEI (MEI): sócios/estabelecimentos são arrays (ME/EPP
 * pode ter mais de um), e cada estabelecimento tem um bloco grande de campos opcionais
 * ("informacaoOpcional") que só se aplica em cenários específicos listados na doc
 * (transferência entre estabelecimentos do mesmo titular, revendedor ambulante, etc.).
 */

export class SituacaoEspecialDefisDto {
  @IsInt()
  tipoEvento!: number;

  /** Formato AAAAMMDD (ex.: 20260315) -- `@Matches` não se aplica a Number, validação de formato fica a cargo do SERPRO. */
  @IsInt()
  dataEvento!: number;
}

export class ComercialExportadoraDefisDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjCompleto deve ter 14 dígitos' })
  cnpjCompleto!: string;

  @IsNumber()
  valor!: number;
}

export class SocioDefisDto {
  @IsString()
  @Matches(/^\d{11}$/, { message: 'cpf deve ter 11 dígitos' })
  cpf!: string;

  @IsNumber()
  rendimentosIsentos!: number;

  @IsNumber()
  rendimentosTributaveis!: number;

  @IsNumber()
  participacaoCapitalSocial!: number;

  @IsNumber()
  irRetidoFonte!: number;
}

export class DoacaoCampanhaEleitoralDefisDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjBeneficiario deve ter 14 dígitos' })
  cnpjBeneficiario!: string;

  @IsInt()
  tipoBeneficiario!: number;

  @IsInt()
  formaDoacao!: number;

  @IsNumber()
  valor!: number;
}

export class OperacaoInterestadualDefisDto {
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'uf deve ter 2 letras' })
  uf!: string;

  @IsNumber()
  valor!: number;

  @IsInt()
  tipoOperacao!: number;
}

export class ValorPorMunicipioDefisDto {
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'uf deve ter 2 letras' })
  uf!: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'codMunicipio deve ter 4 dígitos' })
  codMunicipio!: string;

  @IsNumber()
  valor!: number;
}

export class RateioRegimeEspecialDefisDto extends ValorPorMunicipioDefisDto {
  @IsString()
  numeroRegime!: string;
}

export class RateioDecisaoJudicialDefisDto extends ValorPorMunicipioDefisDto {
  @IsString()
  identificacaoDecisao!: string;
}

export class RateioOutrosDefisDto extends ValorPorMunicipioDefisDto {
  @IsString()
  origemExigencia!: string;
}

export class MudancaOutroMunicipioDefisDto {
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'ufOrigem deve ter 2 letras' })
  ufOrigem!: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'codigoMunicipioOrigem deve ter 4 dígitos' })
  codigoMunicipioOrigem!: string;

  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'ufDestino deve ter 2 letras' })
  ufDestino!: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'codigoMunicipioDestino deve ter 4 dígitos' })
  codigoMunicipioDestino!: string;

  /** Formato AAAAMMDD (ex.: 20260315). */
  @IsInt()
  dataMudanca!: number;
}

export class InformacaoOpcionalEstabelecimentoDefisDto {
  @IsOptional()
  @IsNumber()
  saidaTransferenciaMercadoria?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  vendasRevendedorAmbulante?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  preparosComercializacaoRefeicoes?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  producoesRurais?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  aquisicoesProdutoresRurais?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  aquisicoesDispensadosInscricao?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsNumber()
  autoInfracaoPago?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RateioRegimeEspecialDefisDto)
  rateiosReceitaRegimeEspecial?: RateioRegimeEspecialDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RateioDecisaoJudicialDefisDto)
  rateiosDecisaoJudicial?: RateioDecisaoJudicialDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RateioOutrosDefisDto)
  rateiosReceitaOutrosRateios?: RateioOutrosDefisDto[];
}

export class EstabelecimentoDefisDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjCompleto deve ter 14 dígitos' })
  cnpjCompleto!: string;

  @IsNumber()
  estoqueInicial!: number;

  @IsNumber()
  estoqueFinal!: number;

  @IsNumber()
  saldoCaixaInicial!: number;

  @IsNumber()
  saldoCaixaFinal!: number;

  @IsNumber()
  aquisicoesMercadoInterno!: number;

  @IsNumber()
  importacoes!: number;

  @IsNumber()
  totalEntradasPorTransferencia!: number;

  @IsNumber()
  totalSaidasPorTransferencia!: number;

  @IsNumber()
  totalDevolucoesVendas!: number;

  @IsNumber()
  totalEntradas!: number;

  @IsNumber()
  totalDevolucoesCompras!: number;

  @IsNumber()
  totalDespesas!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OperacaoInterestadualDefisDto)
  operacoesInterestaduais?: OperacaoInterestadualDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  issRetidosFonte?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  prestacoesServicoComunicacao?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MudancaOutroMunicipioDefisDto)
  mudancaOutroMunicipio?: MudancaOutroMunicipioDefisDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValorPorMunicipioDefisDto)
  prestacoesServicoTransporte?: ValorPorMunicipioDefisDto[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => InformacaoOpcionalEstabelecimentoDefisDto)
  informacaoOpcional?: InformacaoOpcionalEstabelecimentoDefisDto;
}

export class NaoOptanteDefisDto {
  @IsInt()
  administracaoTributaria!: number;

  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'uf deve ter 2 letras' })
  uf!: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'codigoMunicipio deve ter 4 dígitos' })
  codigoMunicipio!: string;

  @IsString()
  numeroProcesso!: string;
}

export class EmpresaDefisDto {
  @IsNumber()
  ganhoCapital!: number;

  @IsInt()
  qtdEmpregadoInicial!: number;

  @IsInt()
  qtdEmpregadoFinal!: number;

  @IsOptional()
  @IsNumber()
  lucroContabil?: number;

  @IsNumber()
  receitaExportacaoDireta!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ComercialExportadoraDefisDto)
  comerciaisExportadoras?: ComercialExportadoraDefisDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SocioDefisDto)
  socios!: SocioDefisDto[];

  @IsNumber()
  ganhoRendaVariavel!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DoacaoCampanhaEleitoralDefisDto)
  doacoesCampanhaEleitoral?: DoacaoCampanhaEleitoralDefisDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EstabelecimentoDefisDto)
  estabelecimentos!: EstabelecimentoDefisDto[];

  @IsOptional()
  @IsNumber()
  participacaoCotasTesouraria?: number;
}

export class TransmitirDeclaracaoDefisDto {
  @IsString()
  @Matches(/^\d{4}$/, { message: 'anoCalendario deve estar no formato AAAA' })
  anoCalendario!: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SituacaoEspecialDefisDto)
  situacaoEspecial?: SituacaoEspecialDefisDto;

  // Obrigatório só até o ano-calendário 2025 conforme a doc -- mantido opcional aqui pra
  // não travar anos futuros em que o SERPRO deixar de exigir esse campo.
  @IsOptional()
  @IsIn([1, 2])
  inatividade?: number;

  @IsObject()
  @ValidateNested()
  @Type(() => EmpresaDefisDto)
  empresa!: EmpresaDefisDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => NaoOptanteDefisDto)
  naoOptante?: NaoOptanteDefisDto;
}
