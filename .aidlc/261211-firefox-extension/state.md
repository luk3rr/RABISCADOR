# AI-DLC State — firefox-extension

- Intent: 261211-firefox-extension
- Status: IN_PROGRESS
- Profile: mvp   Depth: Standard   Tests: Standard
- Project type: greenfield (referência: `base.js`, userscript original)   Repos: RABISCADOR
- Switches: collaborators=off reviewers=off plan_approval=off walking_skeleton=on autonomy=autonomous (checkpoints waived from UNIT-2; commits still ask) iteration=unit-major
- Verification command: `make check && make package && make test-firefox` (approved 2026-12-11)
- Language: chat=pt-BR files=pt-BR
- Current: phase=construction stage=3.5 UNIT-9   Updated: 2026-12-11

## Route
Legend: [x] done · [>] current · [ ] pending · [S] skipped (reason) · [!] needs redo
### Inception
- [x] 1.1 Intent Capture
- [x] 1.3 Feasibility & Constraints
- [x] 1.4 Scope
- [x] 1.6 Rough Mockups
- [S] 2.1 Reverse Engineering (greenfield; `base.js` é só referência)
- [x] 2.2 Practices Discovery
- [x] 2.3 Requirements
- [x] 2.4 User Stories
- [x] 2.5 Refined Mockups
- [x] 2.6 Domain Design
- [x] 2.7 Units Generation
- [x] 2.8 Contract Design
- [x] 2.9 Delivery Planning
### Construction
- [>] 3.1 Functional design · 3.5 Code generation · 3.6 Build and test · 3.7 CI (por Unit; 3.2–3.4 só quando a Unit pedir)
### Operations
- [S] não há (mvp); publicação na AMO vira proposta ao dono

## Units
| Unit | Depends on | Status | Verified |
|---|---|---|---|
| UNIT-1 Foundation and walking skeleton | — | done | yes (2026-12-11) |
| UNIT-2 Core model | UNIT-1 | done | yes (2026-12-11) |
| UNIT-3 Drawing engine | UNIT-1, UNIT-2 | done | auto (autonomy) |
| UNIT-4 Toolbar and settings UI | UNIT-3 | done | auto (autonomy) |
| UNIT-5 Shape selection and resize | UNIT-3, UNIT-4 | done | auto (autonomy) |
| UNIT-6 Screenshot | UNIT-3, UNIT-4 | done | auto (autonomy) |
| UNIT-7 Persistence and options | UNIT-2, UNIT-4 | done | auto (autonomy) |
| UNIT-8 Integration tests | UNIT-5, UNIT-6, UNIT-7 | done | no |
| UNIT-9 Packaging, docs and release | UNIT-8 | pending | no |

## Open assumptions

- A13 (UNIT-7): salvar e restaurar ao ligar a extensão só precisa de `storage` (sem permissão de host); a permissão opcional `<all_urls>` serve apenas para a restauração automática ao abrir a página (`restore.js` registrado). Isso afina a D8: o recurso básico não depende da permissão. — confirmed: não (a confirmar com o dono na entrega)

## Memory candidates

- C1–C3: promovidos a M-1, M-2, M-3 em 2026-12-11 (gate de retrospectiva da Inception); M-4 acrescentada pelo dono.

- A14 (UNIT-8): T-8.4 (Firefox 128) pulado: o mínimo agora é 140/142 (D3 mudou por `data_collection_permissions`) e só o Firefox 159 está instalado; latência não medida. `make test-android` é semiautomático (um toque manual para ligar a extensão) e não foi executado nesta unidade. — confirmed: não
