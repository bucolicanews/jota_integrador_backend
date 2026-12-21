import { Module } from '@nestjs/common';
import { AssinaturasModule } from '../assinaturas/assinaturas.module';
import { ClientesModule } from '../clientes/clientes.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { CadastrarEmpresaComPlanoUseCase } from './aplicacao/casos-de-uso/cadastrar-empresa-com-plano.usecase';
import { CadastroEmpresaController } from './apresentacao/cadastro-empresa.controller';

// CriarUsuarioUseCase não precisa entrar em imports -- AuthModule é @Global() e já
// exporta ele, disponível em qualquer módulo sem precisar listar explicitamente.
// PlanoDeContasModule/ClientesModule entram sem ciclo: os dois só importam EmpresasModule,
// nunca o contrário.
@Module({
  imports: [EmpresasModule, AssinaturasModule, PlanoDeContasModule, ClientesModule],
  controllers: [CadastroEmpresaController],
  providers: [CadastrarEmpresaComPlanoUseCase],
})
export class CadastroEmpresaModule {}
