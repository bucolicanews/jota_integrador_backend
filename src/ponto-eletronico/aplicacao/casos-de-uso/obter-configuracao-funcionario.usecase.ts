import { Inject, Injectable } from '@nestjs/common';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../../../folha-pagamento/aplicacao/portas/funcionarios-repositorio.port';
import {
  CONFIGURACAO_FUNCIONARIO_REPOSITORIO,
  ConfiguracaoFuncionario,
  ConfiguracaoFuncionarioRepositorioPort,
} from '../portas/configuracao-funcionario-repositorio.port';

/** Posse (próprio funcionário ou gestor) já validada pelo controller antes de chamar. */
@Injectable()
export class ObterConfiguracaoFuncionarioUseCase {
  constructor(
    @Inject(CONFIGURACAO_FUNCIONARIO_REPOSITORIO) private readonly configuracaoRepositorio: ConfiguracaoFuncionarioRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepositorio: FuncionariosRepositorioPort,
  ) {}

  async executar(usuarioId: string): Promise<ConfiguracaoFuncionario | null> {
    const configuracao = await this.configuracaoRepositorio.obterPorUsuario(usuarioId);
    const funcionario = await this.funcionariosRepositorio.buscarPorUsuarioId(usuarioId);

    // cargaHorariaSemanal/tipoEscala não têm coluna própria em ponto_configuracao_funcionario
    // -- vêm sempre da ficha, com ou sem override de jornada.
    if (configuracao) {
      return {
        ...configuracao,
        cargaHorariaSemanal: funcionario?.cargaHorariaSemanal ?? null,
        tipoEscala: funcionario?.tipoEscala ?? null,
      };
    }

    // Sem override de jornada: cai pros valores da ficha (diasFolgaFixos/salário/admissão) em
    // vez de forçar recadastro duplicado -- horasMensais NÃO entra aqui, unidade diferente de
    // cargaHorariaSemanal (semanal x mensal), converter sem validar a fórmula arriscaria a
    // conta de hora extra/falta real (ObterResumoMensalUseCase já tem seu próprio default).
    if (!funcionario) return null;

    return {
      usuarioId,
      salario: funcionario.salarioBase,
      horasMensais: 220,
      diasFolgaFixos: funcionario.diasFolgaFixos ?? [],
      folgaDomingoObrigatoria: (funcionario.diasFolgaFixos ?? []).includes('domingo'),
      dataInicioContrato: funcionario.dataAdmissao,
      cargaHorariaSemanal: funcionario.cargaHorariaSemanal,
      tipoEscala: funcionario.tipoEscala,
    };
  }
}
