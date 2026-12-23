import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { EscopoPapel, InfoPapel, Papel } from '../dominio/papel';
import { FiltroDonoPapel, PERMISSOES_REPOSITORIO, Permissao, PermissoesRepositorioPort } from '../aplicacao/portas/permissoes-repositorio.port';
import { USUARIOS_REPOSITORIO, UsuariosRepositorioPort } from '../aplicacao/portas/usuarios-repositorio.port';
import { AplicarTetoPapelService } from '../aplicacao/servicos/aplicar-teto-papel.service';
import { AtualizarPapelDto } from './dto/atualizar-papel.dto';
import { CriarPapelDto } from './dto/criar-papel.dto';
import { UsuarioAtual } from './decorators/usuario-atual.decorator';
import { Papeis } from './decorators/papeis.decorator';
import { PapeisGuard } from './guards/papeis.guard';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard';
import { UsuarioAutenticado } from './tipos/requisicao-autenticada';

/**
 * CRUD de papéis customizados (/admin/papeis no frontend). SUPER_ADMIN gerencia papel
 * GLOBAL (visível/usável por qualquer contador/empresa) por padrão, ou PRIVADO de uma
 * empresa específica "agindo em nome dela" (via `empresaId` na query/body, sem posse a
 * confirmar); CONTADOR_DONO gerencia papel
 * PRIVADO da própria carteira (escopo contador) -- e, opcionalmente, papel PRIVADO de uma
 * empresa-cliente da própria carteira (escopo empresa, "em nome dela", via `empresaId` na
 * query/body); EMPRESARIO_DONO gerencia papel PRIVADO da própria empresa (escopo empresa).
 * Nunca vê/edita o papel de outro dono fora dessa autoridade. Dono é SEMPRE derivado do
 * `usuarioAtual` (JWT) + posse confirmada contra a carteira real, nunca aceito cru do
 * body (Zero Trust, mesmo padrão de `resolverVinculoPermitido` em auth.controller.ts).
 *
 * RLS em `papeis`/`papel_permissoes` continua exigindo `eh_super_admin()` pra escrita
 * (migration 0002) -- não é o gate real aqui (repositório usa service-role), é defesa em
 * profundidade que ainda não foi generalizada pra reconhecer dono contador/empresa
 * (gap pré-existente, fora do escopo desta mudança).
 */
@Controller('auth/papeis')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class PapeisController {
  constructor(
    @Inject(PERMISSOES_REPOSITORIO) private readonly permissoes: PermissoesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresas: EmpresasRepositorioPort,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuarios: UsuariosRepositorioPort,
    private readonly aplicarTetoPapel: AplicarTetoPapelService,
  ) {}

  /**
   * Resolve o filtro de dono pra listar -- se CONTADOR_DONO pedir `empresaIdConsulta`
   * (agindo em nome de um cliente da própria carteira), confirma posse e troca pro
   * filtro daquela empresa em vez do próprio contador.
   */
  private async filtroDonoDe(usuarioAtual: UsuarioAutenticado, empresaIdConsulta: string | undefined): Promise<FiltroDonoPapel> {
    if (usuarioAtual.papel === Papel.CONTADOR_DONO) {
      if (empresaIdConsulta) {
        await this.exigirEmpresaDaCarteira(empresaIdConsulta, usuarioAtual.contadorId!);
        return { contadorId: null, empresaId: empresaIdConsulta };
      }
      return { contadorId: usuarioAtual.contadorId, empresaId: null };
    }
    if (usuarioAtual.papel === Papel.EMPRESARIO_DONO) {
      return { contadorId: null, empresaId: usuarioAtual.empresaId };
    }
    // SUPER_ADMIN: sem posse pra confirmar (autoridade total), mas "agindo em nome de
    // uma empresa" (empresaIdConsulta) troca pro filtro daquela empresa -- mesmo
    // princípio do ramo CONTADOR_DONO acima, só sem o `exigirEmpresaDaCarteira`.
    if (empresaIdConsulta) {
      return { contadorId: null, empresaId: empresaIdConsulta };
    }
    return { contadorId: null, empresaId: null }; // global
  }

  /** Catálogo de papéis (globais + os privados do dono, ou da empresa-cliente informada) -- alimenta a tabela de /admin/papeis e o select de "Papel" na criação de usuário. */
  @Get()
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO, Papel.EMPRESARIO_DONO)
  async listar(
    @Query('empresaId') empresaIdConsulta: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<InfoPapel[]> {
    return this.permissoes.listarPapeis(await this.filtroDonoDe(usuarioAtual, empresaIdConsulta));
  }

  /** Teto atual (papel_permissoes) desse papel -- preenche o checklist de edição. */
  @Get(':id/permissoes')
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO, Papel.EMPRESARIO_DONO)
  async obterPermissoes(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Permissao[]> {
    await this.exigirPosseOuGlobal(id, usuarioAtual);
    return this.permissoes.listarPermissoesDoPapel(id);
  }

  @Post()
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO, Papel.EMPRESARIO_DONO)
  async criar(@Body() dto: CriarPapelDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<InfoPapel> {
    // Dono e escopo são FORÇADOS pelo papel de quem chama (+ posse confirmada quando
    // aplicável), nunca aceitos crus do body -- CONTADOR_DONO cria pra própria carteira
    // (escopo contador) OU, se informar `empresaId`, em nome de um cliente da própria
    // carteira (escopo empresa, posse confirmada); EMPRESARIO_DONO só pra própria empresa.
    // SUPER_ADMIN mantém o comportamento original: cria papel GLOBAL com o escopo que escolher.
    let escopo: EscopoPapel;
    let contadorId: string | null = null;
    let empresaId: string | null = null;

    if (usuarioAtual.papel === Papel.CONTADOR_DONO) {
      if (dto.empresaId) {
        await this.exigirEmpresaDaCarteira(dto.empresaId, usuarioAtual.contadorId!);
        escopo = 'empresa';
        empresaId = dto.empresaId;
      } else {
        escopo = 'contador';
        contadorId = usuarioAtual.contadorId;
      }
    } else if (usuarioAtual.papel === Papel.EMPRESARIO_DONO) {
      escopo = 'empresa';
      empresaId = usuarioAtual.empresaId;
    } else if (dto.empresaId) {
      // SUPER_ADMIN "agindo em nome de" uma empresa (mesmo contexto do GET listar acima)
      // -- sem posse pra confirmar, autoridade total. Faltava esse ramo: o papel criado
      // aqui ficava escopo='empresa' com empresaId sempre null (órfão/global de verdade),
      // nunca aparecia pra ninguém daquela empresa depois.
      escopo = 'empresa';
      empresaId = dto.empresaId;
    } else {
      if (!dto.escopo) {
        throw new BadRequestException('escopo é obrigatório pra papel global');
      }
      escopo = dto.escopo;
    }

    return this.permissoes.criarPapel({
      nome: dto.nome,
      escopo,
      descricao: dto.descricao ?? null,
      permissaoIds: dto.permissaoIds ?? [],
      contadorId,
      empresaId,
    });
  }

  /**
   * SUPER_ADMIN edita nome/escopo/descrição/teto de qualquer papel GLOBAL, inclusive os 7
   * de sistema (pedido explícito 2026-11-12, revertendo a trava original da migration
   * 20261108000002). RISCO ACEITO E DOCUMENTADO: `Papel.SUPER_ADMIN` etc são string
   * literals hardcoded em ~45-60 `@Papeis(Papel.X)` pelo código -- renomear a linha de um
   * desses 7 aqui NÃO atualiza esses literais, e todo usuário com esse papel passa a
   * carregar um `nome` que não bate com nenhuma checagem (perde acesso, sem aviso, até
   * reverter manualmente no banco). Trocar `escopo` de um papel de sistema (sempre
   * global: contador_id/empresa_id null) também não quebra na hora, mas qualquer
   * atribuição futura a esse papel falha em `validarCoerenciaEscopo` (exige vínculo
   * incompatível com o vínculo null daquela linha). CONTADOR_DONO edita o próprio papel
   * privado OU o de uma empresa-cliente da própria carteira (posse confirmada);
   * EMPRESARIO_DONO só o próprio.
   *
   * Depois de salvar o teto novo, resincroniza TODO usuário que já tem esse papel --
   * revoga as concessões antigas e reaplica o teto atual (mesma lógica de
   * AtualizarPapelUsuarioUseCase, só que disparada daqui em vez de uma troca de papel).
   * Sem isso, editar o papel (ex: restringir "Operador Financeiro" só pra `tarefas`)
   * nunca refletia em quem já tinha sido criado com ele -- usuário ficava preso com as
   * permissões de quando foi criado/ajustado manualmente, por mais que o teto mudasse.
   */
  @Put(':id')
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO, Papel.EMPRESARIO_DONO)
  async atualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarPapelDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<InfoPapel> {
    await this.exigirPosseOuGlobal(id, usuarioAtual);

    await this.permissoes.atualizarPapel(id, {
      nome: dto.nome,
      escopo: dto.escopo,
      descricao: dto.descricao ?? null,
      permissaoIds: dto.permissaoIds ?? [],
    });

    const infoPapelAtualizado = (await this.permissoes.buscarPapelPorId(id))!;

    const vinculos = await this.usuarios.listarVinculosComPapel(id);
    for (const vinculo of vinculos) {
      const concedidasAntes = await this.permissoes.listarPermissoesDoUsuario(vinculo.id);
      for (const permissao of concedidasAntes) {
        await this.permissoes.revogar(vinculo.id, permissao.id);
      }
      await this.aplicarTetoPapel.aplicar(infoPapelAtualizado, vinculo.contadorId, vinculo.empresaId, vinculo.id);
    }

    return infoPapelAtualizado;
  }

  /**
   * Exclusão restrita a papel CUSTOMIZADO (sistema=false) e sem usuário vinculado --
   * pedido explícito 2026-11-12. Os 7 de sistema nunca são excluíveis, nem por
   * SUPER_ADMIN: são resolvidos por nome em ~45-60 lugares do código, e a linha
   * sumir quebra qualquer fluxo que dependa dela existir (criar novo contador/
   * empresário, bootstrap), mesmo sem ninguém usando a linha agora. Posse (dono do
   * papel) segue a mesma regra de `atualizar`.
   */
  @Delete(':id')
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO, Papel.EMPRESARIO_DONO)
  async deletar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    await this.exigirPosseOuGlobal(id, usuarioAtual);

    const papel = await this.permissoes.buscarPapelPorId(id);
    if (!papel) {
      throw new NotFoundException('Papel não encontrado');
    }
    if (papel.sistema) {
      throw new ForbiddenException('Papel de sistema não pode ser excluído');
    }

    const emUso = await this.usuarios.contarUsuariosComPapel(id);
    if (emUso > 0) {
      throw new ConflictException(`Papel em uso por ${emUso} usuário(s) -- reatribua o papel deles antes de excluir.`);
    }

    await this.permissoes.deletarPapel(id);
    return { ok: true };
  }

  /** Lança se a empresa não pertence à carteira deste contador -- Zero Trust, `empresaId` pode ter vindo de query/body cru. */
  private async exigirEmpresaDaCarteira(empresaId: string, contadorId: string): Promise<void> {
    const pertence = await this.empresas.pertenceAoContador(empresaId, contadorId);
    if (!pertence) {
      throw new ForbiddenException('Esta empresa não pertence à sua carteira');
    }
  }

  /**
   * SUPER_ADMIN só age sobre papel global; EMPRESARIO_DONO só sobre o próprio; CONTADOR_DONO
   * sobre o próprio OU o de qualquer empresa da própria carteira -- nunca o de outro dono.
   */
  private async exigirPosseOuGlobal(papelId: string, usuarioAtual: UsuarioAutenticado): Promise<void> {
    const papel = await this.permissoes.buscarPapelPorId(papelId);
    if (!papel) {
      throw new NotFoundException('Papel não encontrado');
    }

    if (usuarioAtual.papel === Papel.CONTADOR_DONO) {
      if (papel.contadorId === usuarioAtual.contadorId) return;
      if (papel.empresaId) {
        const pertence = await this.empresas.pertenceAoContador(papel.empresaId, usuarioAtual.contadorId!);
        if (pertence) return;
      }
      throw new ForbiddenException('Este papel não pertence à sua carteira');
    }
    if (usuarioAtual.papel === Papel.EMPRESARIO_DONO) {
      if (papel.empresaId !== usuarioAtual.empresaId) {
        throw new ForbiddenException('Este papel não pertence à sua empresa');
      }
      return;
    }
    // SUPER_ADMIN -- só o global (sistema ou customizado-global).
    if (papel.contadorId !== null || papel.empresaId !== null) {
      throw new ForbiddenException('Papel privado de outro dono -- gerencie pela carteira/empresa correspondente');
    }
  }
}
