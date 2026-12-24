import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

// @Global(): mesmo motivo de SupabaseModule -- usado por casos de uso/controllers de
// módulos diferentes, sem precisar importar explicitamente em cada um.
@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
