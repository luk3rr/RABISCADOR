# Design — firefox-extension

## 1.6 Rough Mockups

Mockup navegável: [`mockups/bar.html`](mockups/bar.html) (5 estados: desligado, barra, ajustes, forma selecionada, salvar na página; temas claro e escuro).

```mermaid
flowchart LR
  Off["Desligado"] -->|"botão da barra ou atalho"| Bar["Barra inferior"]
  Bar -->|"✕"| Off
  Bar -->|"🎚"| Adj["Painel de ajustes"]
  Bar -->|"desenhar forma"| Sel["Forma selecionada com 8 alças"]
  Sel -->|"tocar fora"| Bar
  Adj -->|"Salvar na página ligado"| Perm["Pedido de permissão do navegador"]
  Perm --> Bar
```

Fluxo do usuário: ligar pelo botão do navegador ou atalho, escolher ferramenta e cor na barra, abrir ajustes para espessura, brilho, opacidade, tinta temporária, modo de entrada e salvar na página. Formas ficam selecionadas ao terminar o desenho.

### Assumptions & open questions

- A5: a barra é única (ferramentas, cores e ações) e rola na horizontal em telas estreitas, como no `base.js`. — confirmed: não

## 2.2 Team practices

Fonte: MIND e MOINEX (somente leitura), `~/.claude/CLAUDE.md` e respostas do dono. Evidência entre parênteses.

| Prática | Como fica no Rabiscador | Evidência |
|---|---|---|
| Makefile com `help` (grep `## `), `check`, `test`, `package`, `fmt`, `install-hooks`, `clean` | Mesmos alvos; `check` = headers + prettier + eslint + tsc + vitest com cobertura + `web-ext lint`; `test-firefox` e `test-android` à parte | `MIND/Makefile`, `MOINEX/Makefile` |
| Cabeçalho `Filename / Created on / Author` em todo arquivo de código, verificado por script | `scripts/check-headers.sh` sobre `*.ts`, `*.mjs`, `*.sh`, `*.css`, `*.html`; JSON e Markdown ficam de fora | `MIND/scripts/check-headers.sh`, CLAUDE.md global |
| Pre-commit em `.githooks/`, ativado por `make install-hooks` | Roda `make pre-commit` (headers, prettier, eslint, tsc, testes unitários) | `.githooks/pre-commit` |
| Commits em inglês, Conventional Commits, sem link de sessão, `Co-Authored-By`; commit só com autorização do dono | Idem | CLAUDE.md global, `MIND/.claude/commands/release.md` |
| CI no GitHub Actions: lint, testes com cobertura, empacotamento | `ci.yml` com jobs `check`, `firefox` (integração headless) e `package` (artefatos `.xpi` e zip do fonte) | `MIND/.github/workflows/ci.yml` |
| `.aidlc/` com memória, backlog `BL-n`, intents `YYMMDD-label` | Idem; idioma pt-BR nos arquivos | `MIND/.aidlc` |
| Release por tag anotada `vX.Y.Z` e `chore: bump version to X.Y.Z` | Versão em `package.json` e `manifest.json` sincronizadas por script | `MIND/.claude/commands/release.md`, `MOINEX/CLAUDE.md` |
| CLAUDE.md com build, testes, estilo, arquitetura, cabeçalho, i18n | Idem | `MOINEX/CLAUDE.md` |
| Licença no `LICENSE` e `NOTICE`, `LICENSES.md` das dependências | `LICENSE` (AGPL-3.0), `NOTICE`, relatório de licenças das dependências | `MIND/LICENSE`, `MIND/NOTICE`, `MIND/LICENSES.md` |

**Decisões do dono nesta etapa:** (1) a prática de longo prazo é commit direto na `main`, como o MIND; nesta intent o trabalho fica no branch `pacu` e só entra na `main` com autorização; (2) cobertura mínima de 80% de linhas e funções no núcleo (geometria, estado, formas, borracha, armazenamento), com a cola DOM fora da meta; (3) `make check` roda só lint, tipos e testes unitários; a integração no Firefox é `make test-firefox` local e job de CI; o emulador Android é manual (`make test-android`).

**Ambiente:** Firefox 159, geckodriver 0.37.1, Node 22.22, pnpm 12, adb e emulador com AVD `tablet` (x86_64) disponíveis.

### Assumptions & open questions

- A6: a meta de 80% usa `include` explícito no `vitest.config.ts` (a lista do núcleo). — confirmed: sim (decisão do dono)

## 2.5 Refined Mockups

[`mockups/bar.html`](mockups/bar.html) agora tem 8 estados: desligado, barra, ajustes, forma selecionada, salvar na página, caneta não detectada, erros e screenshot (claro e escuro pelo tema do sistema).

**Especificação de interação**

- **Barra:** uma linha rolável na horizontal, no pé da página, com `env(safe-area-inset-bottom)`. Ordem: 👁 minimizar · ferramentas (caneta, marca-texto, retângulo, círculo, triângulo, borracha, selecionar) · paleta + seletor de cor · ajustes (🎚) · tinta temporária (⏳) · mão (✋) · desfazer · refazer · limpar · screenshot · fechar. 👁 reduz a barra a um botão flutuante, mantendo os desenhos visíveis.
- **Ajustes:** painel acima da barra com espessura, brilho (glow), opacidade, "some após" (visível só com tinta temporária), modo de entrada (só caneta / dedo e caneta), "salvar na página" e "tratar toque fino como caneta"; prévia do traço. Valores por grupo (caneta, marca-texto, formas) como no `base.js`.
- **Seleção:** a forma recém-desenhada fica selecionada; 8 alças de 14 px (alvo de toque de 40 px), arrastar o corpo move, tocar fora desfaz a seleção; tecla Delete e botão 🗑 apagam a forma; Shift mantém a proporção; Esc cancela a seleção.
- **Teclado (desktop):** `Alt+Shift+R` liga/desliga; Ctrl+Z desfaz; Ctrl+Shift+Z refaz; Esc sai da seleção; só valem com a barra ligada e o foco fora de campos de texto da página.
- **Estados e mensagens:** desligado (nada na página), ligado, caneta não detectada (indicador cinza), permissão negada, armazenamento cheio, screenshot em andamento ("Gerando imagem…"), screenshot salvo, erro de captura. Mensagens como toasts, 2,2 s (erros 5 s).
- **Acessibilidade:** `aria-label` e `title` de todo botão via i18n, `aria-pressed` nos alternadores, foco visível, ordem de tabulação igual à visual, contraste AA, temas claro e escuro pelo `prefers-color-scheme`.
- **Cuidados de toque:** nada na barra dispara o desenho; eventos dentro da barra não chegam à página; o clique que termina um traço é engolido.

### Assumptions & open questions

- A10: o sufixo do arquivo do screenshot é `rabiscador-AAAA-MM-DD-HH-MM-SS.png`. — confirmed: não

## 2.6 Domain Design

### Componentes

```mermaid
flowchart LR
  subgraph Browser["Firefox (MV3)"]
    BG["background (event page)"]
    OPT["options page"]
    ST[("storage.local")]
  end
  subgraph Page["Aba do usuário"]
    RS["restore.js (script registrado, opcional)"]
    CT["content.js (injetado sob demanda)"]
  end
  BTN["botão da barra / atalho"] --> BG
  BG -->|"scripting.executeScript + toggle"| CT
  RS -->|"chave da página tem desenho?"| ST
  RS -->|"restore"| BG
  CT <-->|"settings, desenhos"| ST
  CT -->|"capture"| BG
  BG -->|"captureVisibleTab / captureTab"| CT
  OPT -->|"permissions.request"| BG
  OPT <--> ST
  BG -->|"registerContentScripts"| RS
```

Legenda: o `content.js` é injetado só quando o usuário liga; o `restore.js` só existe se o usuário concedeu a permissão opcional e ligou "salvar na página".

### Módulos (TypeScript, `src/`)

| Camada | Pasta | Responsabilidade | Pura (sem DOM) |
|---|---|---|---|
| Núcleo | `src/core/` | geometria, formas, modelo, histórico, borracha, classificação de entrada, configurações, serialização | sim |
| Content | `src/content/` | canvas em camadas, âncoras, eventos pointer, barra (shadow DOM), screenshot, ponto de entrada | não |
| Background | `src/background/` | ativação, captura, registro do script de restauração | não |
| Opções | `src/options/` | página de opções: permissão, esquecer tudo | não |
| Compartilhado | `src/shared/` | tipos de mensagens, i18n, chaves de armazenamento, constantes | sim |

### Modelo de domínio

```mermaid
classDiagram
  class Item {
    +string id
    +ItemKind kind
    +Anchor anchor
    +Style style
    +number expiresAt
  }
  class FreehandItem { +Point[] points }
  class ShapeItem { +ShapeKind shape +Rect box }
  class Anchor { +string kind +string selector }
  class Style { +string color +number width +number alpha +number glow }
  class History { +Command[] undo +Command[] redo }
  class Scene { +Item[] items +add() +remove() +update() }
  Item <|-- FreehandItem
  Item <|-- ShapeItem
  Item --> Anchor
  Item --> Style
  Scene --> Item
  History --> Scene
```

`ShapeItem.box` é a caixa em coordenadas da âncora; os vértices saem da caixa e do tipo da forma, então redimensionar é só mudar a caixa (por isso as formas ficam redimensionáveis sem refazer o desenho). O item temporário tem `expiresAt` e fica fora do histórico e da persistência.

### Fluxo de um traço

```mermaid
sequenceDiagram
  participant P as Pointer events
  participant C as Classificador (core)
  participant S as Scene + History
  participant R as Renderer (2 canvases)
  P->>C: pointerdown/move/up (type, buttons, pressure)
  C-->>P: ação: draw, erase, ignore ou scroll
  P->>S: comandos (add item, update, remove)
  S->>R: invalida região
  R->>R: camada fixa (itens) + camada viva (traço atual, alças)
```

### Decisões (ADR)

#### ADR-1 MV3 com activeTab, injeção sob demanda  — Status: accepted
Context: uso geral e permissões mínimas (NFR-1). Decision: `action.onClicked` e comando chamam `scripting.executeScript` no `content.js` e enviam `toggle`; sem `content_scripts` declarativo nem permissão de host na instalação. Alternatives: content script em `<all_urls>` (rejeitado: permissão ampla). Consequences: o script precisa ser idempotente (global de guarda). Related: FR-1, NFR-1.

#### ADR-2 TypeScript estrito, núcleo puro, esbuild em IIFE  — Status: accepted
Context: D4, testabilidade. Decision: `src/core` e `src/shared` sem DOM nem `browser.*`; esbuild gera `content.js`, `background.js`, `restore.js`, `options.js` (IIFE, sem minificar) em `dist/`; o fonte é entregue à AMO como zip. Alternatives: JS puro sem bundler (rejeitado: sem módulos no content script). Consequences: `make package` produz também o zip do fonte (NFR-11). Related: NFR-8, NFR-11.

#### ADR-3 Duas camadas de canvas e coordenadas do conteúdo  — Status: accepted
Context: desempenho (NFR-4) e ancoragem (FR-12). Decision: canvas "fixo" com os itens (redesenhado em rolagem, resize e mudança de cena, com recorte por caixa visível) e canvas "vivo" com o traço atual, alças e a seleção; o traço guarda pontos relativos à origem da âncora (página ou caixa rolável) e é transformado na hora de desenhar. Alternatives: um canvas só (como o `base.js`, redesenha tudo a cada ponto; rejeitado), canvas do tamanho da página (rejeitado: limites de memória). Consequences: índice por caixa delimitadora e cache do caminho; glow só em itens visíveis. Related: FR-12, NFR-4.

#### ADR-4 Persistência por script registrado e permissão em página de extensão  — Status: accepted
Context: D8; `permissions.request` precisa de gesto do usuário. Decision: a permissão opcional `<all_urls>` é pedida na página de opções (e a barra abre as opções se faltar); concedida, o background registra `restore.js` com `persistAcrossSessions`; o `restore.js` (≈1 KB) só consulta a chave da página em `storage.local` e, se houver desenho, pede ao background a injeção do `content.js` em modo "restaurar" (desenhos visíveis, barra fechada). Alternatives: pedir a permissão direto do botão da barra (rejeitado: gesto não é garantido a partir de mensagem do content script). Consequences: sem a permissão, tudo funciona só em memória; revogação desregistra o script (`permissions.onRemoved`). Related: FR-13, FR-14, NFR-3, R4.

#### ADR-5 Classificador de entrada puro  — Status: accepted
Context: S Pen/dedo/mouse e riscos de R1. Decision: `core/input.ts` recebe `{pointerType, buttons, pressure, width, height, mode, forcePen, tool}` e devolve `draw`, `erase`, `ignore` ou `passthrough`; o botão da caneta é `buttons & (2|32)`; a contingência trata `touch` com contato menor que um limite como caneta. Consequences: toda a regra de dedo/caneta é testável sem navegador. Related: FR-7, FR-10, FR-18.

#### ADR-6 Seleção, alças e redimensionamento como geometria pura  — Status: accepted
Context: FR-6. Decision: `core/geometry.ts` oferece `resizeBox(box, handle, delta, {keepRatio, minSize})` e `hitHandle`; o content só traduz eventos em chamadas. Consequences: redimensionar é um comando de histórico (`update box`), desfazível. Related: FR-6, FR-8.

#### ADR-7 Screenshot no background, costura no content  — Status: accepted
Context: D9, sem html2canvas. Decision: o content esconde a barra e pede `capture`; o background usa `tabs.captureVisibleTab` (e `tabs.captureTab` com `rect` quando houver suporte); a página inteira rola, captura e costura num canvas no content, com o fallback "só área visível" se a captura de página inteira não funcionar. Related: FR-15, FR-16, R2.

#### ADR-8 Variante de build só para testes  — Status: accepted
Context: WebDriver não aciona o botão da barra. Decision: `make build-test` gera um pacote separado com um `content_scripts` de teste em `http://127.0.0.1/*` que liga a extensão por um evento do documento; esse pacote nunca é o publicado, e um teste de pacote garante que o `.xpi` final não tem o gancho. Related: NFR-2, NFR-10.

### Assumptions & open questions

- A11: `getBytesInUse` não existe no Firefox; o tamanho guardado é calculado pelo próprio repositório de armazenamento (JSON serializado). — confirmed: não
- A12: `scripting.executeScript` com `activeTab` no Firefox Android funciona após o clique no botão do menu de extensões; a provar no emulador. — confirmed: não

## 2.7 Units of work

### UNIT-1 — Foundation and walking skeleton
- Purpose: repositório, ferramentas e a menor fatia ponta a ponta: botão liga a extensão, aparece uma barra mínima e um traço livre é desenhado com caneta, dedo ou mouse; o evento mostra o `pointerType`.
- Covers: FR-1, NFR-1, NFR-8 (base); riscos R1 e A12 provados no emulador.
- Scope in: `package.json` (pnpm), `tsconfig`, esbuild, `manifest`, `_locales` (esqueleto), Makefile (`help`, `check`, `test`, `package`, `fmt`, `install-hooks`), `check-headers.sh`, ESLint, Prettier, Vitest, `.githooks`, `LICENSE`, `NOTICE`, esqueletos de README e CLAUDE.md, ícone provisório, CI mínimo. Out: ferramentas e UI completas.
- Interfaces: contrato de mensagens `toggle` (ver 2.8).
- DoD: `make check` e `make package` passam; a extensão carrega no Firefox 159 com `web-ext run` em perfil descartável; o emulador Android registra o `pointerType` de caneta simulada (ou o limite é documentado).
- Depends on: —

### UNIT-2 — Core model
- Purpose: toda a lógica pura e testável.
- Covers: FR-5 (vértices), FR-6 (geometria), FR-7 (busca de alvo), FR-8 (histórico), FR-9 (expiração), FR-10 e FR-18 (classificador), FR-13 e FR-17 (serialização, chave da página, validação de configurações), NFR-4 (índice espacial), NFR-12.
- Scope in: `core/geometry`, `shapes`, `scene`, `history`, `eraser`, `input`, `settings`, `serialize`, `pagekey`, `spatial`. Out: DOM e `browser.*`.
- Interfaces: tipos de 2.6; funções puras.
- DoD: testes unitários com cobertura ≥ 80% (linhas e funções) no núcleo; teste de propriedade em redimensionamento e histórico.
- Depends on: UNIT-1

### UNIT-3 — Drawing engine
- Purpose: desenhar de verdade.
- Covers: FR-3, FR-4, FR-5, FR-7 (botão da caneta), FR-9, FR-10, FR-11, FR-12, FR-18, NFR-4, NFR-5.
- Scope in: canvas fixo + vivo, âncoras (página, caixa rolável, iframe de mesma origem), eventos pointer, `touch-action`, cancelar traço com 2 ponteiros, tinta temporária com fade, indicador de caneta, desempenho. Out: barra completa.
- DoD: testes em happy-dom para eventos e âncoras; teste de desempenho de NFR-4; verificação manual no Firefox.
- Depends on: UNIT-1, UNIT-2

### UNIT-4 — Toolbar and settings UI
- Purpose: a barra do mockup e as configurações lembradas.
- Covers: FR-2, FR-17, FR-19, FR-20, NFR-7, NFR-9.
- Scope in: barra e painel em shadow DOM, ferramentas, paleta e seletor, sliders com prévia, modos de entrada, i18n pt_BR e en, temas, teclado, toasts, `storage.local` das configurações. Out: seleção de formas.
- DoD: testes de DOM; paridade das chaves de i18n; sem literais de UI no código.
- Depends on: UNIT-3

### UNIT-5 — Shape selection and resize
- Purpose: formas redimensionáveis como no Samsung Notes.
- Covers: FR-6, FR-8 (desfazer, refazer e limpar na UI e no teclado).
- Scope in: seleção, 8 alças, mover, apagar, Shift, ferramenta Selecionar, comandos no histórico.
- DoD: testes de interação (arrastar alça muda a caixa; desfazer devolve); verificação manual com caneta e mouse.
- Depends on: UNIT-3, UNIT-4

### UNIT-6 — Screenshot
- Purpose: captura nativa.
- Covers: FR-15, FR-16.
- Scope in: `capture` no background, ocultar a barra, PNG com data, página inteira com costura e fallback, spike de `captureTab` com `rect`.
- DoD: testes da costura e do nome do arquivo; captura real no Firefox; limites do Android documentados.
- Depends on: UNIT-3, UNIT-4

### UNIT-7 — Persistence and options
- Purpose: salvar desenhos por página.
- Covers: FR-13, FR-14, NFR-3, NFR-12.
- Scope in: repositório de armazenamento com limite e erros, página de opções (permissão, esquecer página e tudo), registro e remoção do `restore.js`, modo "restaurar", `permissions.onRemoved`.
- DoD: testes do repositório e do fluxo de permissão com `browser` simulado; verificação real em Firefox (recarregar e voltar).
- Depends on: UNIT-2, UNIT-4

### UNIT-8 — Integration tests (Firefox and Android)
- Purpose: provar a extensão de verdade.
- Covers: NFR-5, NFR-6, NFR-10, regressão de FR-1..FR-15.
- Scope in: `make build-test`, suíte WebDriver (geckodriver, perfil descartável, ações pen, touch, mouse), páginas de teste locais (rolagem, caixa rolável, iframe, estilo hostil), job de CI, roteiro e script do emulador Android (`make test-android`).
- DoD: `make test-firefox` verde; resultado do emulador registrado.
- Depends on: UNIT-5, UNIT-6, UNIT-7

### UNIT-9 — Packaging, docs and release
- Purpose: tornar publicável.
- Covers: NFR-2, NFR-11, NFR-13.
- Scope in: `make package` (`.xpi` + zip do fonte), teste do pacote (sem gancho de teste, sem URL remota), `web-ext lint`, ícones finais, README completo (pt-BR e en), CLAUDE.md, `docs/` (privacidade, ficha da loja, arquitetura), `NOTICE` e licenças, remoção do `base.js`, CI completo, proposta de publicação.
- DoD: `make check` e `make package` passam; checklist de publicação entregue ao dono.
- Depends on: UNIT-8

### Dependency order

```mermaid
flowchart LR
  U1["UNIT-1 Foundation"] --> U2["UNIT-2 Core"]
  U1 --> U3["UNIT-3 Engine"]
  U2 --> U3
  U3 --> U4["UNIT-4 Toolbar"]
  U3 --> U5["UNIT-5 Selection"]
  U4 --> U5
  U3 --> U6["UNIT-6 Screenshot"]
  U4 --> U6
  U2 --> U7["UNIT-7 Persistence"]
  U4 --> U7
  U5 --> U8["UNIT-8 Integration"]
  U6 --> U8
  U7 --> U8
  U8 --> U9["UNIT-9 Release"]
```

Ordem topológica: 1, 2, 3, 4, 5, 6, 7, 8, 9 (construção em série, unidade a unidade).

### Story → Unit map

| Story | Unit dona |
|---|---|
| US-1 | UNIT-4 (liga: UNIT-1) |
| US-2 | UNIT-3 |
| US-3 | UNIT-3 |
| US-4 | UNIT-4 |
| US-5 | UNIT-5 |
| US-6 | UNIT-3 |
| US-7 | UNIT-3 |
| US-8 | UNIT-7 (âncora: UNIT-3) |
| US-9 | UNIT-6 |
| US-10 | UNIT-4 |

### FR/NFR → Unit map

| Unit | FR | NFR |
|---|---|---|
| UNIT-1 | FR-1 | NFR-1, NFR-8 |
| UNIT-2 | — (suporte) | NFR-4 (índice) |
| UNIT-3 | FR-3, FR-4, FR-5, FR-7, FR-9, FR-10, FR-11, FR-12, FR-18 | NFR-4, NFR-5 |
| UNIT-4 | FR-2, FR-17, FR-19, FR-20 | NFR-7, NFR-9 |
| UNIT-5 | FR-6, FR-8 | — |
| UNIT-6 | FR-15, FR-16 | — |
| UNIT-7 | FR-13, FR-14 | NFR-3, NFR-12 |
| UNIT-8 | — (regressão) | NFR-6, NFR-10 |
| UNIT-9 | — | NFR-2, NFR-11, NFR-13 |

### Assumptions & open questions

- A13: UNIT-2 não é dona de FR porque entrega só lógica pura; suas funções entram na DoD das unidades que as usam. — confirmed: não

## 2.8 Contract Design

### Mensagens (`runtime.sendMessage`, tipos em `src/shared/messages.ts`)

| Mensagem | De → Para | Corpo | Resposta |
|---|---|---|---|
| `toggle` | background → content | `{type:"toggle"}` | `{active:boolean}` |
| `restore` | background → content | `{type:"restore"}` | `{restored:number}` |
| `capture-visible` | content → background | `{type:"capture-visible"}` | `{ok:true,dataUrl}` ou `{ok:false,error}` |
| `capture-full` | content → background | `{type:"capture-full",rect}` | idem, ou `{ok:false,error:"unsupported"}` |
| `page-has-drawing` | restore.js → background | `{type:"page-has-drawing",key}` | `{inject:boolean}` |
| `open-options` | content → background | `{type:"open-options",reason}` | `{ok:true}` |

Erros sempre `{ok:false, error:<código>}`, com códigos: `unsupported`, `permission-denied`, `quota`, `failed`.

### Armazenamento (`storage.local`)

| Chave | Valor | Observação |
|---|---|---|
| `settings` | `{v:1, tool, colors:{pen,highlighter,shape}, widths, alphas, glow, temporary, seconds, inputMode ("auto"|"penOnly"|"penAndFinger"), saveEnabled, forcePen}` | validada e migrada por `core/settings` |
| `page:<key>` | `{v:1, updatedAt, bytes, items:[...]}` | `key` = origem + caminho + query, sem `#`, em minúsculas no host |
| `pageIndex` | `{v:1, totalBytes, pages:{<key>:{updatedAt,bytes}}}` | usado para o limite de ~5 MB e para listar/esquecer |

Item serializado: `{id, kind:"freehand"|"shape", shape?:"rect"|"ellipse"|"triangle", anchor:{kind:"page"}|{kind:"box",selector}, style:{color,width,alpha,glow}, points?:[[x,y],...], box?:{x,y,w,h}}`. Itens temporários nunca são salvos.

### Manifest (MV3)

`manifest_version:3`; `browser_specific_settings.gecko:{id:"rabiscador@luk3rr.com", strict_min_version:"128.0", data_collection_permissions:{required:["none"]}}` e `gecko_android.strict_min_version:"128.0"`; `permissions:["activeTab","scripting","storage"]`; `optional_host_permissions:["<all_urls>"]`; `action` (sem popup); `background:{scripts:["background.js"]}`; `commands:{"_execute_action":{suggested_key:{default:"Alt+Shift+R"}}}`; `options_ui:{page:"options.html",open_in_tab:true}`; `default_locale:"en"`; nomes e descrições por `__MSG_..__`.

### i18n

Chaves em `snake_case` (`tool_pen`, `toast_saved`, `option_save_page`…), idênticas em `_locales/en` e `_locales/pt_BR`; o teste de paridade falha se faltar uma ou sobrar placeholder.

### Versionamento

`settings.v` e `page:*.v` começam em 1; uma versão maior que a conhecida é ignorada sem apagar; uma menor passa por migração testada.

### Assumptions & open questions

- A14: `data_collection_permissions` é obrigatório nas novas extensões da AMO; a forma exata (`required:["none"]`) é validada pelo `web-ext lint` na UNIT-1. — confirmed: não
