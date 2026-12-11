# Tasks — firefox-extension

## 2.9 Delivery plan

- **Verification command:** `make check && make package && make test-firefox` (proposto; aprovação pendente). `make check` = headers + Prettier + ESLint + `tsc --noEmit` + Vitest com cobertura + build + `web-ext lint`. `make test-firefox` = suíte WebDriver em Firefox com perfil descartável (a partir da UNIT-1, cresce a cada unidade). O emulador Android é `make test-android`, manual, fora do comando.
- Ordem segue o DAG de `design.md § 2.7`. Walking skeleton: UNIT-1. Construção em série, unidade a unidade, com checkpoint por unidade.
- Commits: nunca sem autorização do dono; cada unidade propõe um ou mais commits atômicos (Conventional Commits, inglês).

### Bolts

| Bolt | Unidades | Meta e Definition of Done | Hipótese de confiança | Riscos |
|---|---|---|---|---|
| BOLT-1 | UNIT-1, UNIT-2 | Repositório com ferramentas, esqueleto que desenha e núcleo puro com 80% de cobertura; S Pen no emulador medida | Alta, exceto R1 | R1 (S Pen como toque) |
| BOLT-2 | UNIT-3, UNIT-4 | Desenhar com todas as ferramentas e entradas, barra completa e i18n | Média: ancoragem e desempenho | R3, R5 |
| BOLT-3 | UNIT-5, UNIT-6, UNIT-7 | Redimensionar formas, screenshot, persistência e opções | Média: página inteira e permissão no Android | R2, R4 |
| BOLT-4 | UNIT-8, UNIT-9 | Integração completa, pacote, docs e proposta de publicação | Alta | pacote da AMO |

## Tasks

Formato: `T-<unidade>.<n>` — descrição (FR/NFR) — teste. `[ ]` aberta, `[x]` feita.

### UNIT-1 — Foundation and walking skeleton

- [x] T-1.1 `package.json` (pnpm), `tsconfig` estrito, `.editorconfig`, `.gitignore`, `LICENSE` AGPL-3.0, `NOTICE` (NFR-8) — `pnpm install` e `tsc --noEmit` passam
- [x] T-1.2 Prettier e ESLint (0 avisos, regras TS) (NFR-8) — `make fmt` e `make lint`
- [x] T-1.3 `scripts/check-headers.sh` (Filename/Created on/Author em `*.ts`, `*.mjs`, `*.sh`, `*.css`, `*.html`) e seu teste (NFR-8) — script falha num arquivo sem cabeçalho (teste de shell)
- [x] T-1.4 Vitest com cobertura v8 e `include` do núcleo, meta 80% (NFR-8) — `make test`
- [x] T-1.5 esbuild: `content.js`, `background.js`, `restore.js`, `options.js` em IIFE para `dist/`, manifest gerado do template com a versão do `package.json` (NFR-1, NFR-11) — teste lê `dist/manifest.json` e confere permissões
- [x] T-1.6 Manifest MV3 (id, `strict_min_version` 128, `activeTab`, `scripting`, `storage`, `optional_host_permissions`, `data_collection_permissions`, comando `_execute_action`) e `_locales` mínimos (FR-1, NFR-1) — `web-ext lint` sem erros
- [x] T-1.7 Background: `action.onClicked` → `executeScript` idempotente + `toggle`; content: sobreposição, barra mínima com ✕ e desenho livre com `pointer` (FR-1) — teste unitário do background com `browser` simulado e do content em happy-dom
- [x] T-1.8 Makefile (`help`, `check`, `test`, `package`, `fmt`, `lint`, `install-hooks`, `pre-commit`, `build-test`, `test-firefox`, `clean`) e `.githooks/pre-commit` — `make help` lista os alvos; `make check` verde
- [x] T-1.9 Harness `make test-firefox`: build de teste (gancho ADR-8), servidor local de páginas de teste, geckodriver com perfil descartável, caso "liga e desenha uma linha com ações pen/mouse" (FR-1) — suíte verde no Firefox 159
- [x] T-1.10 Spike R1/A12: emulador Android com Firefox, instalar a extensão (`web-ext run --target firefox-android`), registrar `pointerType` de `adb shell input stylus`, de toque e de mouse; documentar em `docs/android-validation.md` — registro do resultado
- [x] T-1.11 Esqueletos de README e CLAUDE.md e CI mínimo (`ci.yml`: check) (NFR-8) — o job roda os mesmos alvos do Makefile

**Resumo da UNIT-1 (2026-12-11, verificada):** `make check && make package && make test-firefox` passou (exit 0): 19 testes unitários com 100% de cobertura no escopo medido, `web-ext lint` sem erros nem avisos, `.xpi` gerado e 5 testes WebDriver no Firefox 159 (liga, mouse, toque real, caneta sintética, desliga). Spike R1/A12 no Firefox Android 162 (emulador): injeção por `activeTab` funciona e `adb input stylus` chega como `pointerType: pen` (toque como `touch`); ver `docs/android-validation.md`.
- Arquivos: `package.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc.json`, `vitest*.config.ts`, `Makefile`, `scripts/{build.mjs,check-headers.sh,test-check-headers.sh}`, `.githooks/pre-commit`, `.github/workflows/ci.yml`, `src/{manifest.json,background,content,shared,_locales,icons}`, `tests/{unit,e2e}`, `docs/android-validation.md`, `README.md`, `CLAUDE.md`, `LICENSE`, `NOTICE`.
- Como rodar: `make install && make check && make package && make test-firefox`.
- Desvios: (1) `strict_min_version` subiu de 128 para 140 (Android 142), porque `data_collection_permissions` só existe a partir daí e o `web-ext lint` avisa abaixo; (2) TypeScript fixado em 6.x, pois o typescript-eslint ainda não suporta o 7; (3) o WebDriver do Firefox não tem ponteiro de caneta: os casos de caneta no desktop usam `PointerEvent` sintético, e a caneta real foi checada no Android.

### UNIT-2 — Core model

- [x] T-2.1 `core/geometry` (pontos, caixas, distância a segmento, `resizeBox` com 8 alças, `hitHandle`, `keepRatio`, tamanho mínimo) (FR-6) — testes e teste de propriedade (caixa nunca inverte nem sai do mínimo)
- [x] T-2.2 `core/shapes` (vértices de retângulo, elipse, triângulo a partir da caixa; contorno amostrado para a borracha) (FR-5) — testes
- [x] T-2.3 `core/scene` e `core/spatial` (índice por caixa; consulta por região) (NFR-4) — testes e medição com 2.000 itens
- [x] T-2.4 `core/history` (comandos add/remove/update/clear, desfazer, refazer, limite) (FR-8) — testes, inclusive refazer após novo comando
- [x] T-2.5 `core/eraser` (alvo por proximidade com raio e largura) (FR-7) — testes
- [x] T-2.6 `core/input` (classificador: pen/touch/mouse × modo × botão × ferramenta × contingência) (FR-10, FR-18) — tabela de casos completa
- [x] T-2.7 `core/settings` (padrões, validação, migração) (FR-17) — testes com dados corrompidos e versão futura
- [x] T-2.8 `core/serialize` e `core/pagekey` (formato do contrato 2.8, chave sem `#`, limite) (FR-13, NFR-12) — testes de ida e volta e de limite
- [x] T-2.9 `core/fade` (expiração e fator de transparência) (FR-9) — testes com relógio simulado

**Resumo da UNIT-2 (2026-12-11, verificada):** `make check && make package && make test-firefox` exit 0; 75 testes unitários, cobertura do escopo medido: 100% linhas, 100% funções, 99% instruções.
- Arquivos: `src/core/{types,geometry,shapes,spatial,scene,history,eraser,input,settings,fade,pagekey,ids,serialize}.ts`, `tests/unit/core/*`.
- Como rodar: `make coverage`.
- Desvios: (1) a âncora `{kind:'box', selector}` não guarda `ox/oy` (a origem sai do elemento em tempo de desenho), então o contrato 2.8 foi ajustado; (2) o teste de propriedade achou um defeito real em `resizeBox` com proporção (altura abaixo do mínimo) e foi corrigido; (3) `inputMode` ganhou o valor `auto` no modelo de configurações (o padrão automático da decisão D6).

### UNIT-3 — Drawing engine

- [x] T-3.1 `content/anchor` (página, caixa rolável, iframe de mesma origem, shadow DOM) e transformação de coordenadas (FR-12) — happy-dom e integração com página de caixa rolável
- [x] T-3.2 `content/renderer` (canvas fixo e vivo, DPR, redimensionar, recorte por viewport, glow, `mix-blend-mode`) (FR-3, FR-4, NFR-4) — teste de desempenho de 2.000 traços ≤ 16 ms p95
- [x] T-3.3 `content/pointer` (eventos capturados, coalescidos, classificador, cancelamento com 2 ponteiros, `touch-action`, engolir clique, contexto) (FR-3, FR-10, FR-11) — happy-dom
- [x] T-3.4 Formas por arrasto (FR-5) e marca-texto (FR-4) — integração Firefox: forma ocupa a caixa AB
- [x] T-3.5 Borracha: ferramenta e botão da caneta (`buttons & (2|32)`), enquanto pressionado (FR-7) — happy-dom e Firefox com ação pen e botão
- [x] T-3.6 Tinta temporária com fade fora do histórico (FR-9) — relógio simulado e Firefox
- [x] T-3.7 Indicador de caneta e contingência (FR-18) — happy-dom (estado `penSeen`/`mode` no host e `forcePen` testados; o indicador visual final entra na barra da UNIT-4)
- [x] T-3.8 Integração Firefox: pen, touch e mouse nos dois modos; a página rola com dedo no modo "só caneta" (FR-10, FR-11) — suíte `test-firefox`

### UNIT-4 — Toolbar and settings UI

- [x] T-4.1 `shared/i18n` e `_locales` (en e pt_BR) com todas as chaves da barra (FR-19, NFR-9) — teste de paridade e de literais
- [x] T-4.2 `content/bar` (shadow DOM): ferramentas, paleta, seletor de cor, ações, minimizar (FR-2, FR-20) — happy-dom
- [x] T-4.3 Painel de ajustes com sliders (espessura, brilho, opacidade, segundos), modo de entrada, contingência e prévia (FR-2) — happy-dom
- [x] T-4.4 Configurações lembradas em `storage.local` (FR-17) — teste com `browser.storage` simulado
- [x] T-4.5 Acessibilidade, temas claro e escuro, teclado e toasts (NFR-7) — teste de DOM (aria, foco, alvos) e revisão manual
- [x] T-4.6 Integração Firefox: trocar cor e brilho altera o próximo traço; idioma pt-BR e en (FR-2, FR-19) — suíte `test-firefox` (en no Firefox real; pt-BR por teste de paridade de chaves e conferência manual, pois o Firefox de teste não tem pacote de idioma)

### UNIT-5 — Shape selection and resize

- [x] T-5.1 Seleção e alças desenhadas na camada viva, `hitHandle` (FR-6) — happy-dom
- [x] T-5.2 Redimensionar, mover, apagar e Shift como comandos de histórico (FR-6, FR-8) — happy-dom
- [x] T-5.3 Ferramenta Selecionar e seleção automática da forma recém-desenhada (FR-6) — happy-dom
- [x] T-5.4 Desfazer, refazer e limpar na UI e no teclado (FR-8) — happy-dom
- [x] T-5.5 Integração Firefox: arrastar a alça muda a caixa e desfazer a devolve (FR-6) — suíte `test-firefox`

### UNIT-6 — Screenshot

- [x] T-6.1 `capture-visible` no background e ocultar a barra no content (FR-15) — `browser` simulado
- [x] T-6.2 Nome do arquivo, PNG e download sem permissão extra (FR-15) — teste unitário
- [x] T-6.3 Spike `captureTab` com `rect` no Firefox desktop e Android; decidir caminho (FR-16) — registro em `docs/`
- [x] T-6.4 Página inteira: `captureTab` com `rect` + desenhos por cima (sem costura; no Android cai no fallback), limite de memória, fallback com aviso (FR-16) — teste da costura
- [x] T-6.5 Integração Firefox: o PNG inclui os traços e não a barra (FR-15) — suíte `test-firefox`

### UNIT-7 — Persistence and options

- [ ] T-7.1 Repositório de armazenamento (`page:*`, `pageIndex`, limite, erros, ordem de gravação segura) (FR-13, NFR-12) — testes com quota simulada
- [ ] T-7.2 Gravação com debounce e restauração ao ligar; âncoras que não resolvem ficam ocultas, não apagadas (FR-13) — happy-dom
- [ ] T-7.3 Página de opções (permissão, "salvar na página", esquecer página e tudo com confirmação) (FR-13, FR-14) — happy-dom
- [ ] T-7.4 Registro do `restore.js`, `page-has-drawing`, `permissions.onRemoved` e modo "restaurar" (FR-13) — `browser` simulado
- [ ] T-7.5 Declaração de nenhuma rede e nenhum dado fora do aparelho (NFR-3) — teste de varredura de `fetch`/`XMLHttpRequest` e de rede na integração
- [ ] T-7.6 Integração Firefox: salvar, recarregar, restaurar e esquecer (FR-13, FR-14) — suíte `test-firefox`

### UNIT-8 — Integration tests (Firefox and Android)

- [ ] T-8.1 Páginas de teste (rolagem longa, caixa rolável, iframe mesmo origem, estilo hostil, links) (FR-12, NFR-10) — usadas pela suíte
- [ ] T-8.2 Casos de ponta a ponta de FR-1..FR-15 consolidados (regressão) — suíte `test-firefox` completa
- [ ] T-8.3 NFR-10: a página hostil não altera a barra e a extensão não altera a página — suíte
- [ ] T-8.4 NFR-5 e NFR-6: latência e execução no Firefox mínimo (128) e atual (159) — suíte com duas versões, se o Firefox 128 estiver disponível
- [ ] T-8.5 Job `firefox` do CI e `make test-android` (roteiro com `adb`, tela de resultados) — job verde; roteiro executado no emulador
- [ ] T-8.6 Relatório de testes manuais no tablet real (a executar pelo dono) — checklist em `docs/`

### UNIT-9 — Packaging, docs and release

- [ ] T-9.1 `make package`: `.xpi` e zip do fonte (`web-ext build` + `git archive`), determinístico (NFR-11) — teste do pacote
- [ ] T-9.2 Teste do pacote: sem gancho de teste, sem URL remota, sem `eval` (NFR-2) — `make check`
- [ ] T-9.3 Ícones finais (48, 96, 128 e SVG) e capturas para a loja — arquivos presentes e válidos
- [ ] T-9.4 README completo (pt-BR e en), CLAUDE.md, `docs/` (arquitetura, privacidade, ficha da loja, notas para o revisor da AMO) — links e comandos verificados
- [ ] T-9.5 Relatório de licenças das dependências (NFR-13) — `make licenses`
- [ ] T-9.6 CI completo, release por tag (workflow que anexa o `.xpi` e o zip), comando `release` — workflow validado por `act` ou revisão
- [ ] T-9.7 Remover `base.js` (histórico preserva) e checar referências — `git grep base.js`
- [ ] T-9.8 Proposta final de publicação (GitHub, `web-ext sign`/AMO, ficha, declarações) ao dono — documento entregue

### Assumptions & open questions

- A15: `make test-firefox` é parte do comando de verificação desde a UNIT-1; o Firefox 128 pode não estar disponível localmente (T-8.4 então testa só o 159 e registra o limite). — confirmed: não
