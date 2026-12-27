import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { TELEGRAM_VINCULOS_REPOSITORIO, TelegramVinculosRepositorioPort } from '../portas/telegram-vinculos-repositorio.port';

const VALIDADE_MINUTOS = 15;

export interface CodigoVinculoTelegram {
  codigo: string;
  expiraEm: string;
}

/** Gerado na tela de configurações, consumido pelo webhook quando o usuário manda "/vincular <CODIGO>" pro bot único da plataforma. */
@Injectable()
export class GerarCodigoVinculoTelegramUseCase {
  constructor(@Inject(TELEGRAM_VINCULOS_REPOSITORIO) private readonly repositorio: TelegramVinculosRepositorioPort) {}

  async executar(empresaId: string, geradoPor: string): Promise<CodigoVinculoTelegram> {
    const codigo = randomBytes(4).toString('hex').toUpperCase();
    const expiraEm = new Date(Date.now() + VALIDADE_MINUTOS * 60 * 1000).toISOString();

    await this.repositorio.gerarCodigo(empresaId, codigo, expiraEm, geradoPor);

    return { codigo, expiraEm };
  }
}
