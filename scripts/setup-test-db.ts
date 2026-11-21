// Cria a pilha Supabase ISOLADA de teste (supabase-test/, portas +100 da pilha de dev local
// em supabase/config.toml) -- nunca reaproveitar a pilha de dev pra testes automatizados
// (reset destruiria dado manual seu). Idempotente: rodar de novo não duplica nada.
//
// Uso:
//   npm run test:e2e:setup-db
//   npm run test:e2e:up
//   npm run test:e2e
//   npm run test:e2e:down
import * as fs from 'node:fs';
import * as path from 'node:path';

const RAIZ = path.resolve(__dirname, '..');
const CONFIG_ORIGEM = path.join(RAIZ, 'supabase', 'config.toml');
const DIR_TESTE = path.join(RAIZ, 'supabase-test', 'supabase');
const CONFIG_DESTINO = path.join(DIR_TESTE, 'config.toml');
const MIGRATIONS_ORIGEM = path.join(RAIZ, 'supabase', 'migrations');
const MIGRATIONS_DESTINO = path.join(DIR_TESTE, 'migrations');

// +100 em toda porta da pilha de dev -- nenhuma dessas é usada por mais nada no projeto.
const DESLOCAMENTO_PORTA = 100;

function deslocarPortas(conteudo: string): string {
  return conteudo
    .replace(/^project_id = "jota_integrador"$/m, 'project_id = "jota_integrador_test"')
    .replace(/^(port|shadow_port) = (\d+)$/gm, (_linha, chave: string, valor: string) => `${chave} = ${Number(valor) + DESLOCAMENTO_PORTA}`);
}

function main(): void {
  fs.mkdirSync(DIR_TESTE, { recursive: true });

  const configOriginal = fs.readFileSync(CONFIG_ORIGEM, 'utf8');
  fs.writeFileSync(CONFIG_DESTINO, deslocarPortas(configOriginal));

  // db.seed: sem seed.sql neste projeto -- fixtures de teste vêm de test/helpers/fixtures.ts
  // via Admin API (usuário via Auth não dá pra INSERT direto em auth.users).
  const comSeedDesligado = fs
    .readFileSync(CONFIG_DESTINO, 'utf8')
    .replace(/(\[db\.seed\]\s*\n(?:#.*\n)*)enabled = true/, '$1enabled = false');
  fs.writeFileSync(CONFIG_DESTINO, comSeedDesligado);

  if (!fs.existsSync(MIGRATIONS_DESTINO)) {
    // junction no Windows (não exige admin), symlink nos demais SOs -- nunca cópia: cópia
    // dessincroniza da pasta real na primeira migration nova.
    fs.symlinkSync(MIGRATIONS_ORIGEM, MIGRATIONS_DESTINO, process.platform === 'win32' ? 'junction' : 'dir');
    console.log(`Link de migrations criado: ${MIGRATIONS_DESTINO} -> ${MIGRATIONS_ORIGEM}`);
  } else {
    console.log('Link de migrations já existe, mantido.');
  }

  console.log(`Config de teste escrito em ${CONFIG_DESTINO} (portas +${DESLOCAMENTO_PORTA}).`);
  console.log('Próximo passo: npm run test:e2e:up');
}

main();
