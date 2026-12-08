import { Module } from '@nestjs/common';
import { CertificadosModule } from '../../certificados/certificados.module';
import { AssinadorXmlDsigEnvelopedService } from './assinador-xmldsig-enveloped.service';

// CofreCertificadosService não precisa de import -- CofreModule é @Global(). Só precisa
// de CertificadosModule pelo CERTIFICADOS_REPOSITORIO (buscarRefsAtivoPorEmpresa).
@Module({
  imports: [CertificadosModule],
  providers: [AssinadorXmlDsigEnvelopedService],
  exports: [AssinadorXmlDsigEnvelopedService],
})
export class AssinaturaXmlModule {}
