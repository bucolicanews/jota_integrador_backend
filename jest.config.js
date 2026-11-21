// Jest pra testes UNITÁRIOS (src/**/*.spec.ts, mock de infraestrutura, sem banco/rede).
// E2E (test/**/*.e2e-spec.ts, banco real da pilha isolada) tem config própria em
// test/jest-e2e.json -- rodar com `npm run test:e2e`, nunca misturado aqui.
module.exports = {
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
};
