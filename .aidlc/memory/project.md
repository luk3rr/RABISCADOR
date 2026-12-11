# Memória do projeto (regras aprovadas)

<!-- Só regras aprovadas. Uma por linha, a mais nova no fim. Retirar, não apagar. -->
- M-1 · 2026-12-11 · src: gate 2.2, intent 261211-firefox-extension · Regra: a cobertura mínima é 80% de linhas e funções no núcleo (`src/core`, `src/shared`, armazenamento); a cola DOM fica fora da meta e é coberta pela integração. · Por quê: decisão do dono; mede o que é lógica.
- M-2 · 2026-12-11 · src: gate 2.2 · Regra: `make check` roda só cabeçalhos, formatação, lint, tipos, testes unitários com cobertura, build e `web-ext lint`; a integração no Firefox é `make test-firefox` (local e job de CI) e o emulador Android é manual (`make test-android`). · Por quê: `make check` rápido; integração exige Firefox e geckodriver.
- M-3 · 2026-12-11 · src: gate 1.3 · Regra: nenhum código remoto em runtime, permissões mínimas (`activeTab`, `scripting`, `storage`, host opcional), dados só no aparelho e nenhuma requisição de rede; a declaração de dados da AMO é "nenhum dado coletado". · Por quê: regras da AMO e privacidade.
- M-4 · 2026-12-11 · src: pedido do dono · Regra: ideias futuras entram só em `.aidlc/backlog.md` (`BL-n`); nenhum commit sem a autorização do dono (stage, mostrar, explicar, perguntar). · Por quê: regras do MIND e do CLAUDE.md global.
