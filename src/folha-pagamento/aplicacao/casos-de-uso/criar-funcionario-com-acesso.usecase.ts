import { Injectable, Inject } from '@nestjs/common';
import { CriarUsuarioUseCase, ResultadoCriarUsuario } from '../../../auth/aplicacao/casos-de-uso/criar-usuario.usecase';
import { USUARIOS_REPOSITORIO, UsuariosRepositorioPort } from '../../../auth/aplicacao/portas/usuarios-repositorio.port';
import { AtualizarFuncionarioUseCase } from './atualizar-funcionario.usecase';
import { CriarFuncionarioUseCase } from './criar-funcionario.usecase';
import { DadosNovoFuncionario, Funcionario } from '../portas/funcionarios-repositorio.port';

export interface DadosAcessoFuncionario {
  email: string;
  /** Nome de qualquer linha de `papeis` (sistema ou customizado pela empresa) -- resolvido via buscarPapelPorNome. */
  papel: string;
}

export interface EntradaCriarFuncionarioComAcesso {
  dadosFuncionario: DadosNovoFuncionario;
  acesso: DadosAcessoFuncionario | null;
}

export interface ResultadoCriarFuncionarioComAcesso {
  funcionario: Funcionario;
  usuario: ResultadoCriarUsuario | null;
}

/**
 * Cadastro de funcionário não termina mais em "sem acesso, ponto nunca vê esse
 * funcionário" -- orquestra os 2 passos (criar funcionário / criar+convidar usuário),
 * cada um reaproveitando o usecase que já existia, sem duplicar regra nenhuma. Mesmo
 * padrão/ordem de CadastrarEmpresaComPlanoUseCase: acesso é sempre opcional, e quando
 * pedido entra DEPOIS do funcionário já existir -- se a criação do usuário falhar
 * (e-mail duplicado, papel inexistente), o funcionário já cadastrado fica "pela
 * metade" (sem acesso), recuperável depois atualizando usuarioId manualmente -- mesmo
 * risco aceito documentado lá.
 */
@Injectable()
export class CriarFuncionarioComAcessoUseCase {
  constructor(
    private readonly criarFuncionario: CriarFuncionarioUseCase,
    private readonly atualizarFuncionario: AtualizarFuncionarioUseCase,
    private readonly criarUsuario: CriarUsuarioUseCase,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuariosRepositorio: UsuariosRepositorioPort,
  ) {}

  async executar(entrada: EntradaCriarFuncionarioComAcesso): Promise<ResultadoCriarFuncionarioComAcesso> {
    const funcionario = await this.criarFuncionario.executar(entrada.dadosFuncionario);

    if (!entrada.acesso) {
      return { funcionario, usuario: null };
    }

    const empresaId = entrada.dadosFuncionario.empresaId;
    // Funcionário sempre pertence a uma empresa -- nunca o escopo "contador" aqui, por
    // isso não precisa da resolução genérica multi-escopo de auth.controller.ts.
    const infoPapel = await this.usuariosRepositorio.buscarPapelPorNome(entrada.acesso.papel, { contadorId: null, empresaId });

    const usuario = await this.criarUsuario.executar({
      nome: entrada.dadosFuncionario.nome,
      email: entrada.acesso.email,
      infoPapel,
      contadorId: null,
      empresaId,
    });

    await this.atualizarFuncionario.executar(funcionario.id, empresaId, { usuarioId: usuario.id });

    return { funcionario: { ...funcionario, usuarioId: usuario.id }, usuario };
  }
}
