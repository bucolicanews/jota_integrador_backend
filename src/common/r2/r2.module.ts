import { Global, Module } from '@nestjs/common';
import { R2Service } from './r2.service';

// @Global(): mesmo motivo do CofreModule -- qualquer módulo que precise anexar documento
// (hoje só folha-pagamento/funcionario-documentos) usa sem reimportar explicitamente.
@Global()
@Module({
  providers: [R2Service],
  exports: [R2Service],
})
export class R2Module {}
