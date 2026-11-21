import { SupabaseClient } from '@supabase/supabase-js';

/** Gera um CNPJ com dígitos verificadores válidos (mesmo algoritmo de `empresa.ts::validarCnpj`) -- raiz aleatória evita colisão com o unique index entre fixtures. */
export function gerarCnpjValido(): string {
  const raiz = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join('');
  const base = `${raiz}0001`; // filial 0001

  const calcularDv = (parcial: string, pesos: number[]): number => {
    const soma = parcial.split('').reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const dv1 = calcularDv(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const dv2 = calcularDv(base + dv1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base}${dv1}${dv2}`;
}

export async function criarContador(admin: SupabaseClient): Promise<{ id: string }> {
  const { data, error } = await admin
    .from('contadores')
    .insert({ nome: 'Contador Fixture E2E', cnpj_cpf: gerarCnpjValido(), email: `contador-${Date.now()}@teste.local` })
    .select('id')
    .single();
  if (error) throw new Error(`Falha ao criar contador fixture: ${error.message}`);
  return data as { id: string };
}

export interface OverridesEmpresa {
  modoAcessoSerpro?: 'procuracao' | 'certificado_proprio';
  inscricaoMunicipal?: string | null;
  codigoMunicipio?: string | null;
}

export async function criarEmpresa(
  admin: SupabaseClient,
  contadorId: string,
  overrides: OverridesEmpresa = {},
): Promise<{ id: string; cnpj: string }> {
  const { data, error } = await admin
    .from('empresas')
    .insert({
      contador_id: contadorId,
      razao_social: 'Empresa Fixture E2E',
      cnpj: gerarCnpjValido(),
      regime_tributario: 'simples_nacional',
      modo_acesso_serpro: overrides.modoAcessoSerpro ?? 'certificado_proprio',
      // `??` trataria override EXPLÍCITO `null` como "sem override" (mesma regra pra
      // undefined) -- errado aqui, onde `null` é um valor de teste de propósito (gate de
      // dados fiscais ausentes). Checar a chave, não o valor.
      inscricao_municipal: 'inscricaoMunicipal' in overrides ? overrides.inscricaoMunicipal : '12345',
      codigo_municipio: 'codigoMunicipio' in overrides ? overrides.codigoMunicipio : '3550308', // São Paulo (IBGE) -- só valor de fixture, não validado contra tabela de municípios real.
    })
    .select('id, cnpj')
    .single();
  if (error) throw new Error(`Falha ao criar empresa fixture: ${error.message}`);
  return data as { id: string; cnpj: string };
}

export interface DadosUsuarioFixture {
  email: string;
  senha: string;
  papelNome: string;
  contadorId?: string | null;
  empresaId?: string | null;
}

/** Cria usuário no Supabase Auth (Admin API) + sincroniza app_metadata (mesmo formato de `ProvedorIdentidadeSupabase.sincronizarClaims`) + linha em `usuarios`. */
export async function criarUsuarioFixture(admin: SupabaseClient, dados: DadosUsuarioFixture): Promise<{ id: string }> {
  const { data: papel, error: erroPapel } = await admin
    .from('papeis')
    .select('id, escopo, nunca_restringe')
    .eq('nome', dados.papelNome)
    .single();
  if (erroPapel || !papel) throw new Error(`Papel "${dados.papelNome}" não encontrado no catálogo (migrations aplicadas?)`);

  const { data: authUser, error: erroAuth } = await admin.auth.admin.createUser({
    email: dados.email,
    password: dados.senha,
    email_confirm: true,
    app_metadata: {
      papel: dados.papelNome,
      escopo: papel.escopo,
      nunca_restringe: papel.nunca_restringe,
      contador_id: dados.contadorId ?? null,
      empresa_id: dados.empresaId ?? null,
      metodo_2fa: 'nenhum',
    },
  });
  if (erroAuth || !authUser.user) throw new Error(`Falha ao criar usuário fixture no Auth: ${erroAuth?.message}`);

  const { error: erroUsuarios } = await admin.from('usuarios').insert({
    id: authUser.user.id,
    nome: 'Usuário Fixture E2E',
    email: dados.email,
    papel_id: papel.id,
    contador_id: dados.contadorId ?? null,
    empresa_id: dados.empresaId ?? null,
  });
  if (erroUsuarios) throw new Error(`Falha ao criar linha em usuarios: ${erroUsuarios.message}`);

  return { id: authUser.user.id };
}

/** Login real (signInWithPassword) -- JWT de verdade, mesmo caminho que o SupabaseAuthGuard valida em produção. */
export async function loginComo(anon: SupabaseClient, email: string, senha: string): Promise<string> {
  const { data, error } = await anon.auth.signInWithPassword({ email, password: senha });
  if (error || !data.session) throw new Error(`Falha no login fixture: ${error?.message}`);
  return data.session.access_token;
}
