import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { SaldoInsuficienteFilter } from '../../src/common/filtros/saldo-insuficiente.filter';

/** Mesmo bootstrap de `src/main.ts`, sem `listen()`/CORS/helmet (supertest fala direto com o handler HTTP em memória). */
export async function criarAppDeTeste(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { logger: false });

  app.useGlobalFilters(new SaldoInsuficienteFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  await app.init();
  return app;
}
