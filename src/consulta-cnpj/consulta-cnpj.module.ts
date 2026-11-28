import { Module } from '@nestjs/common';
import { ConsultarCnpjUseCase } from './aplicacao/casos-de-uso/consultar-cnpj.usecase';
import { ConsultarCnpjCompletoUseCase } from './aplicacao/casos-de-uso/consultar-cnpj-completo.usecase';
import { ConsultaCnpjController } from './apresentacao/consulta-cnpj.controller';
import { ConsultaCnpjClient } from './infraestrutura/consulta-cnpj.client';

@Module({
  controllers: [ConsultaCnpjController],
  providers: [ConsultaCnpjClient, ConsultarCnpjUseCase, ConsultarCnpjCompletoUseCase],
})
export class ConsultaCnpjModule {}
