import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { criarAppDeTeste } from './helpers/app';
import { criarContador, criarEmpresa, criarUsuarioFixture, loginComo } from './helpers/fixtures';
import { clienteAdminDeTeste, clienteAnonDeTeste } from './helpers/supabase-admin';

/**
 * Fase 2 (numeração gapless multi-série) -- prova que `obter_proximo_numero_rps` nunca
 * duplica/pula número mesmo sob concorrência real (lock de linha, FOR UPDATE), e que o
 * endpoint HTTP de criar/listar série funciona ponta a ponta com JWT real do Supabase Auth.
 */
describe('Séries RPS/DPS (Fase 2)', () => {
  let app: INestApplication;
  const admin = clienteAdminDeTeste();
  const anon = clienteAnonDeTeste();
  let empresaId: string;
  let token: string;

  beforeAll(async () => {
    app = await criarAppDeTeste();

    const contador = await criarContador(admin);
    const empresa = await criarEmpresa(admin, contador.id);
    empresaId = empresa.id;

    // CONTADOR_DONO (não EMPRESARIO_DONO) -- AssinaturaAtivaInterceptor (global, gate de
    // plano/crédito) só se aplica a papéis de empresa, exigiria fixture de `assinaturas`/
    // `planos` sem relação com o que este teste prova (numeração). Contador dono da
    // empresa passa pelo mesmo `exigirPosse` (ehContadorDono) sem esse gate extra.
    const email = `contador-dono-${Date.now()}@teste.local`;
    const senha = 'Senha-Fixture-123!';
    await criarUsuarioFixture(admin, { email, senha, papelNome: 'CONTADOR_DONO', contadorId: contador.id });
    token = await loginComo(anon, email, senha);
  });

  afterAll(async () => {
    await app.close();
  });

  it('cria e lista série via API com JWT real', async () => {
    const criar = await request(app.getHttpServer())
      .post(`/empresas/${empresaId}/series-nfse`)
      .set('Authorization', `Bearer ${token}`)
      .send({ serie: 'A' });
    expect(criar.status).toBe(201);
    expect(criar.body).toMatchObject({ serie: 'A', proximoNumero: 1, ativo: true });

    const listar = await request(app.getHttpServer())
      .get(`/empresas/${empresaId}/series-nfse`)
      .set('Authorization', `Bearer ${token}`);
    expect(listar.status).toBe(200);
    expect(listar.body).toHaveLength(1);
  });

  it('nunca duplica/pula número sob concorrência real (RPC obter_proximo_numero_rps)', async () => {
    await request(app.getHttpServer())
      .post(`/empresas/${empresaId}/series-nfse`)
      .set('Authorization', `Bearer ${token}`)
      .send({ serie: 'B' });

    const QUANTIDADE_PARALELA = 15;
    const resultados = await Promise.all(
      Array.from({ length: QUANTIDADE_PARALELA }, () =>
        admin.rpc('obter_proximo_numero_rps', { p_empresa_id: empresaId, p_serie: 'B' }),
      ),
    );

    const numeros = resultados.map((r) => {
      if (r.error) throw new Error(`RPC falhou: ${r.error.message}`);
      return r.data as number;
    });

    const unicos = new Set(numeros);
    expect(unicos.size).toBe(QUANTIDADE_PARALELA); // nenhum número repetido
    expect([...unicos].sort((a, b) => a - b)).toEqual(Array.from({ length: QUANTIDADE_PARALELA }, (_, i) => i + 1)); // 1..15, sem furo
  });

  it('rejeita reservar número de série inexistente/inativa', async () => {
    const resultado = await admin.rpc('obter_proximo_numero_rps', { p_empresa_id: empresaId, p_serie: 'INEXISTENTE' });
    expect(resultado.error).not.toBeNull();
    expect(resultado.error!.message).toContain('não encontrada ou inativa');
  });
});
