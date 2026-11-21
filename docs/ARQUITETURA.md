# Arquitetura — jota_integrador_backend (JOTA FISCAL)

Herda `may_memory/22-ENGENHARIA/DIRETRIZES-ENGENHARIA-SOFTWARE.md` (SOLID, Clean Architecture, complexidade ciclomática) e `may_memory/21-SEGURANCA/ARCHITECTURE_SECURITY_RULES 1.md` (multi-tenant, RBAC/ABAC). Este documento aplica esses princípios genéricos à forma específica deste projeto.

## Visão geral

```
                    ┌─────────────────────┐
                    │      FRONTEND        │
                    │      React + Vite    │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │       API JOTA        │
                    │     NestJS (REST)     │
                    └──────────┬───────────┘
                               │
            ┌──────────────────┼──────────────────┐
            ▼                  ▼                  ▼
       PostgreSQL         Redis/Queue        Cofres de Certificado
       (Supabase)         (cache de tokens)  (Plataforma: único, e-CNPJ
            │                  │             da Jota — Empresa: 0..1 por
            │                  │             empresa em Modo B)
            └──────────────────┼──────────────────┘
                               ▼
                    ┌─────────────────────┐
                    │  SerproAuthService +  │
                    │  SerproClient         │
                    └──────────┬───────────┘
                               ▼
                    ┌─────────────────────┐
                    │  Integra Contador /   │
                    │  SERPRO (trial/prod)  │
                    └─────────────────────┘
```

O frontend **nunca** fala diretamente com o SERPRO nem com nenhum cofre de certificado — sempre via API Jota (NestJS). Dois modos coexistem por empresa (`docs/SEGURANCA.md §1`): **Modo A** usa o certificado único da plataforma (Jota) + procuração eletrônica outorgada pela empresa (`§2`); **Modo B** usa um certificado próprio cadastrado por aquela empresa específica.

## Hierarquia de entidades

Nomenclatura de domínio em português (pastas, módulos, entidades, tabelas) — jargão técnico genérico (Controller, Service, DTO, hook) permanece em inglês, como convenção universal já usada até nos documentos de engenharia do vault.

```
Plataforma (Jota)
   ├── CertificadoPlataforma (único, e-CNPJ da Jota — usado no Modo A, config de infra)
   └── Contador                        — "tenant" operacional
          └── Empresa (empresa cliente) — sub-tenant do contador
                 ├── Usuarios (usuários da empresa)
                 ├── modo_acesso_serpro ("procuracao" | "certificado_proprio")
                 ├── Procuracao (Modo A — status ativa/expirada/revogada/pendente)
                 ├── Certificado (Modo B — 0..1 por empresa, cofre isolado)
                 ├── DocumentosFiscais (NF-e, NFC-e, CT-e, NFS-e, XML)
                 ├── RegistroDeCreditos (consumo/saldo de créditos)
                 ├── MensagensCaixaPostal (Caixa Postal)
                 └── LogAuditoria
```

Regra fundamental: nenhum registro de domínio existe sem `empresa_id`, e nenhuma `empresa` existe sem `contador_id` (exceto operação feita pelo Dev Admin, que é auditada como tal, nunca como "sem tenant").

## Módulo de emissão de NFS-e (ADN)

`src/emissao-nfse/` — diferente de `src/notas-servico/` (que só INGERE NFS-e de terceiro). Este módulo monta, assina e transmite o DPS (Declaração de Prestação de Serviços) da própria empresa pro Ambiente de Dados Nacional (ADN, Sistema Nacional NFS-e/RFB).

```
emitir-nfse.usecase.ts (saga)
  1. valida Modo B (certificado_proprio) + inscrição municipal/código município
  2. reserva número gapless (RPC obter_proximo_numero_rps, série configurável por empresa)
  3. monta XML do DPS (dominio/montar-xml-dps.ts)
  4. assina XML-DSig com o certificado da EMPRESA (infraestrutura/assinador-xml-dps.service.ts, xml-crypto)
  5. consulta preço configurável (precos_servicos, SUPER_ADMIN define; 0 = grátis)
  6. debita crédito se preço > 0 (mesmo padrão RPC de debitar_creditos)
  7. transmite à Sefin Nacional (infraestrutura/adn-transmissor.client.ts, mTLS com o cert da empresa)
  8. SÍNCRONO: resposta já traz a NFS-e definitiva ou os erros -- sem protocolo/polling
  9. estorna crédito se a transmissão falhar; persiste + audita nos dois casos
```

v1 só atende empresa em Modo B -- Modo A (procuração SERPRO) fica de fora até confirmar se a procuração Integra Contador cobre o ADN (são sistemas de autorização possivelmente distintos, RFB vs SERPRO).

**Confirmado contra o manual oficial "Manual dos Contribuintes - Emissor Público Nacional"** (gov.br/nfse, lido em 2026-11-21): `POST /nfse` (emissão síncrona), `GET /nfse/{chaveAcesso}` (consulta), `POST/GET /nfse/{chaveAcesso}/eventos` (API de eventos genérica), `GET /dps/{id}` (formato do identificador: cMun(7)+tpInsc(1)+inscriçãoFederal(14, CPF completa com 000)+serie(5)+núm.DPS(15), igual ao que `montarIdDps` já implementava). Substituição é AUTOMÁTICA do lado do ADN: o DPS novo leva `infDPS/subst/chSubstda` (chave da nota antiga) + `cMotivo`, e a Sefin Nacional gera o cancelamento por substituição sozinha -- `SubstituirNfseUseCase` nunca chama cancelamento manual antes de emitir (corrigido 2026-11-21, versão anterior fazia cancelar-depois-emitir, que estava errado).

**Pendências bloqueantes antes de produção real** (comentários `PENDÊNCIA BLOQUEANTE` no código, mesmo princípio do catálogo SERPRO -- nunca confiar em payload sem confirmar contra fonte oficial/trial):
- Schema COMPLETO do DPS/infDPS ainda não lido byte a byte do XSD oficial (`NFSe-ESQUEMAS_XSD-v1.01`/`ANEXO_I-SEFIN_ADN-DPS_NFSe-SNNFSe`, gov.br/nfse) -- um SDK PHP real (Rainzart/nfse-nacional) mostra campos que o builder atual NÃO tem (`regTrib`/regime tributário do prestador, `tpImunidade`, `tpRetISSQN` em vez do `issqn.pAliq/vISS` simplificado usado aqui). Gap conhecido, não corrigido às cegas -- próximo passo é abrir o XLSX oficial, não acumular mais suposição de SDK de terceiro.
- Catálogo completo de `cMotivo` do evento de cancelamento (e101101) ainda incompleto -- só "01 = Erro na Emissão" confirmado pro cancelamento puro (motivos de `subst`/substituição já têm catálogo completo: 01 a 05 + 99).
- Algoritmo de assinatura (RSA-SHA256/C14N) assumido, não confirmado campo a campo.
- Nada disso foi testado contra homologação real (`homolog.sefin.nfse.gov.br`) -- confirmação documental não substitui teste de ponta a ponta.

Validar tudo isso contra o ambiente de homologação oficial antes de habilitar `ADN_AMBIENTE=producao`.

## Camadas (Clean Architecture)

Separar sempre:

- **Presentation** — Controllers (NestJS) / Componentes de UI (React). Só recebem requisição, validam formato (DTO), chamam o Application e devolvem resposta. Zero regra de negócio aqui.
- **Application** (Use Cases / Services) — orquestra regra de negócio: "importar NF-e", "consumir crédito e chamar SERPRO", "consultar situação fiscal".
- **Domain** — entidades e regras invariantes do domínio fiscal (ex: como calcular saldo de crédito, o que torna uma empresa "regular"), sem depender de NestJS/Supabase/HTTP.
- **Infrastructure** — acesso a Supabase, Redis, SERPRO, cofre do certificado da plataforma, gateway de pagamento. Implementa interfaces definidas no Domain/Application (Dependency Inversion).

Nunca misturar regra tributária/fiscal com controller, rota ou query SQL solta.

## Permissões

Nunca usar cadeia de `if/else`/`switch` por papel:

```ts
// Proibido
if (role === "admin") ...
else if (role === "contador") ...
else if (role === "cliente") ...
```

Usar RBAC + matriz de permissões (`recurso:acao`, ex: `empresa:visualizar`, `procuracao:consultar`, `credito:ajustar`) resolvida por um serviço/policy de permissão (`ServicoDePermissoes`), coerente com `ARCHITECTURE_SECURITY_RULES 1.md §6-9` (RBAC+ABAC). O atributo ABAC mais importante aqui é **posse** (este contador é dono desta empresa? este usuário pertence a esta empresa?) — ver `docs/SEGURANCA.md §4`. Rotação do certificado da plataforma **não** entra nessa matriz — é operação de infraestrutura, restrita a `DEV_ADMIN` fora do fluxo normal de permissões de aplicação.

Papéis vêm de um catálogo fixo em tabela (`papeis`/`permissoes`/`papel_permissoes`, não enum hardcoded) — permite cadastrar funcionários com níveis de acesso diferentes tanto do lado da Jota quanto de cada empresa cliente. Catálogo completo e regras de escopo em `docs/BANCO_DE_DADOS.md §1` e `§Papéis do catálogo fixo`.

## Banco de dados

- Toda tabela de domínio: `id`, `empresa_id`, `contador_id` (direto ou via join em `empresas`), `criado_em`, `atualizado_em`.
- Chaves estrangeiras e integridade referencial obrigatórias — nunca `empresa_id` solto sem FK para `empresas`.
- Índices em `empresa_id`/`contador_id` desde o início (são o filtro de toda query do sistema).
- RLS conforme `docs/SEGURANCA.md §4` — validar a cascata contador→empresa, não só um `tenant_id` plano.
- Evitar N+1 ao montar dashboards (situação fiscal agregada de N empresas na carteira de um contador) — usar queries agregadas/views materializadas quando necessário.

## Tratamento de erros

- Nunca deixar exceção da integração SERPRO vazar stack trace/payload cru para o cliente — capturar na camada de Infrastructure, traduzir para erro de domínio (`SerproIndisponivelError`, `CertificadoExpiradoError`) e daí para mensagem humana no Presentation.
- Result Pattern ou exceções customizadas tipadas — nunca `catch` genérico que engole erro sem log.
- Toda falha de integração externa (SERPRO fora do ar, cofre do certificado inacessível) deve isolar o impacto — não pode derrubar o restante da API.

## Limites de complexidade (herdado do vault)

- Complexidade ciclomática ideal ≤ 5, aceitável ≤ 10, acima de 15 dividir obrigatoriamente.
- Guard clauses / early return em vez de `if` aninhado.
- Componentes React até ~300 linhas; lógica complexa vai para hooks/services, não para o componente.
