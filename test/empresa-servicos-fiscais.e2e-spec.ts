import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { criarAppDeTeste } from './helpers/app';
import { criarContador, criarEmpresa, criarUsuarioFixture, loginComo } from './helpers/fixtures';
import { clienteAdminDeTeste, clienteAnonDeTeste } from './helpers/supabase-admin';

/**
 * Fase 1 (dados fiscais) -- prova os dois gates do `CadastrarServicoFiscalUseCase` ponta a
 * ponta via HTTP real: Modo A (procuração) é rejeitado (v1 só Modo B), e Modo B sem
 * inscrição municipal/código do município também -- antes de qualquer tentativa de montar
 * DPS (Fases 4+).
 */
describe('Cadastro de serviço fiscal (Fase 1 -- gates)', () => {
  let app: INestApplication;
  const admin = clienteAdminDeTeste();
  const anon = clienteAnonDeTeste();

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  // CONTADOR_DONO (não EMPRESARIO_DONO) -- AssinaturaAtivaInterceptor (gate global de
  // plano/crédito) só se aplica a papéis de empresa, sem relação com os gates de dados
  // fiscais que este teste prova. Contador dono passa por `exigirPosse` (ehContadorDono).
  async function autenticarComoContador(contadorId: string): Promise<string> {
    const email = `contador-dono-${Date.now()}-${Math.random().toString(36).slice(2)}@teste.local`;
    const senha = 'Senha-Fixture-123!';
    await criarUsuarioFixture(admin, { email, senha, papelNome: 'CONTADOR_DONO', contadorId });
    return loginComo(anon, email, senha);
  }

  it('rejeita empresa em Modo A (procuração) -- v1 só Modo B', async () => {
    const contador = await criarContador(admin);
    const empresa = await criarEmpresa(admin, contador.id, { modoAcessoSerpro: 'procuracao' });
    const token = await autenticarComoContador(contador.id);

    const resposta = await request(app.getHttpServer())
      .post(`/empresas/${empresa.id}/servicos-fiscais`)
      .set('Authorization', `Bearer ${token}`)
      .send({ codigoTributacaoNacional: '0107', descricao: 'Serviço de TI', aliquotaIss: 5 });

    expect(resposta.status).toBe(400);
    expect(resposta.body.message).toMatch(/Modo B/);
  });

  it('rejeita empresa Modo B sem inscrição municipal/código do município', async () => {
    const contador = await criarContador(admin);
    const empresa = await criarEmpresa(admin, contador.id, {
      modoAcessoSerpro: 'certificado_proprio',
      inscricaoMunicipal: null,
      codigoMunicipio: null,
    });
    const token = await autenticarComoContador(contador.id);

    const resposta = await request(app.getHttpServer())
      .post(`/empresas/${empresa.id}/servicos-fiscais`)
      .set('Authorization', `Bearer ${token}`)
      .send({ codigoTributacaoNacional: '0107', descricao: 'Serviço de TI', aliquotaIss: 5 });

    expect(resposta.status).toBe(400);
    expect(resposta.body.message).toMatch(/inscrição municipal/);
  });

  it('cadastra com sucesso quando Modo B + dados fiscais completos', async () => {
    const contador = await criarContador(admin);
    const empresa = await criarEmpresa(admin, contador.id); // defaults já são Modo B + IM/código preenchidos
    const token = await autenticarComoContador(contador.id);

    const resposta = await request(app.getHttpServer())
      .post(`/empresas/${empresa.id}/servicos-fiscais`)
      .set('Authorization', `Bearer ${token}`)
      .send({ codigoTributacaoNacional: '0107', descricao: 'Serviço de TI', aliquotaIss: 5 });

    expect(resposta.status).toBe(201);
    expect(resposta.body).toMatchObject({ codigoTributacaoNacional: '0107', aliquotaIss: 5, ativo: true });

    const listar = await request(app.getHttpServer())
      .get(`/empresas/${empresa.id}/servicos-fiscais`)
      .set('Authorization', `Bearer ${token}`);
    expect(listar.body).toHaveLength(1);
  });
});
