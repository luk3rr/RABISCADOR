# Verificação da fase: Construction

Data: 2026-12-11. Comando aprovado: `make check && make package && make test-firefox`. Resultado: **PASS** (exit 0).

| Verificação                                  | Resultado                                                      |
| -------------------------------------------- | -------------------------------------------------------------- |
| Cabeçalhos, Prettier, ESLint (0 avisos), tsc | OK                                                             |
| Testes unitários (Vitest, 25 arquivos)       | 213 passam; cobertura ~100% linhas/funções no escopo medido    |
| `web-ext lint` (avisos como erros)           | 0 erros, 0 avisos                                              |
| `check-package` no `.xpi`                    | OK: sem gancho de teste, sem rede, sem `host_permissions`      |
| WebDriver no Firefox 159 (6 arquivos)        | 34 passam, 1 pulado (gerador de capturas da loja)             |
| Unidades UNIT-1..UNIT-9                      | Todas feitas; T-8.4 pulada (A14)                               |

## Não provado

- S Pen real e botão da caneta (checklist do dono: `docs/owner-checklist.md`); caneta no desktop é sintética.
- Firefox mínimo (140/142) e latência (NFR-5/6); só o 159 foi testado.
- `make test-android` e `restore.js` com permissão real no Android; captura da página inteira não existe no Android (cai na área visível).
- Diálogo real da permissão `<all_urls>`; página de opções num Firefox real; interface pt-BR num navegador real.
- `release.yml` não executado (sem repositório remoto).

## Desvios a confirmar com o dono

- `strict_min_version` 140 (Android 142), por causa de `data_collection_permissions` (D3 dizia 128).
- A13: salvar e restaurar ao ligar só precisam de `storage`; `<all_urls>` opcional só para restauração automática ao abrir a página.
