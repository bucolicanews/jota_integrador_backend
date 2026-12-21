import { Module } from '@nestjs/common';
import { AssinaturasModule } from '../assinaturas/assinaturas.module';
import { ClientesModule } from '../clientes/clientes.module';
import { ConfiguracaoLancamentosPadraoModule } from '../configuracao-lancamentos-padrao/configuracao-lancamentos-padrao.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { CadastrarEmpresaComPlanoUseCase } from './aplicacao/casos-de-uso/cadastrar-empresa-com-plano.usecase';
import { CadastroEmpresaController } from './apresentacao/cadastro-empresa.controller';

// CriarUsuarioUseCase não precisa entrar em imports -- AuthModule é @Global() e já
// exporta ele, disponível em qualquer módulo sem precisar listar explicitamente.
// PlanoDeContasModule/ClientesModule/ConfiguracaoLancamentosPadraoModule entram sem
// ciclo: nenhum deles importa CadastroEmpresaModule de volta.
@Module({
  imports: [EmpresasModule, AssinaturasModule, PlanoDeContasModule, ClientesModule, ConfiguracaoLancamentosPadraoModule],
  controllers: [CadastroEmpresaController],
  providers: [CadastrarEmpresaComPlanoUseCase],
})
export class CadastroEmpresaModule {}
