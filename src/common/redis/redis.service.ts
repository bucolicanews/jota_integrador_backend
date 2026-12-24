import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Cache best-effort pra dado de EXIBIÇÃO (ex: o que o MenuLateral mostra) -- nunca pra
 * decisão de autorização de verdade (isso continua sempre direto no Postgres, ver
 * PermissoesGuard/ModulosGuard). Sem `REDIS_URL` (dev local não tem) ou com Redis fora
 * do ar, todo `obter` vira cache miss e todo `definir` é no-op -- nunca derruba a
 * requisição por causa do cache.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis | null;

  constructor(config: ConfigService) {
    const url = config.get<string>('REDIS_URL');
    if (!url) {
      this.client = null;
      return;
    }
    this.client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
    this.client.on('error', (erro) => this.logger.warn(`Redis indisponível, seguindo sem cache: ${erro.message}`));
  }

  async obter<T>(chave: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      const valor = await this.client.get(chave);
      return valor ? (JSON.parse(valor) as T) : null;
    } catch {
      return null;
    }
  }

  async definir(chave: string, valor: unknown, ttlSegundos: number): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(chave, JSON.stringify(valor), 'EX', ttlSegundos);
    } catch {
      // best-effort -- falha ao gravar cache nunca é motivo pra falhar a requisição
    }
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }
}
