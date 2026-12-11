# Requirements — firefox-extension

## Original request

Transformar o userscript `base.js` (Caneta S Pen, 459 linhas, só para tecconcursos.com.br, identificadores e textos em português) em uma extensão do Firefox publicável (GitHub + loja AMO), com o mesmo padrão de desenvolvimento do MIND e do MOINEX.

Pedido do dono (resumo fiel): extensão de uso geral para escrever sobre páginas HTML, com os desenhos presos às posições do conteúdo quando a página é rolada; cores para a caneta; formas prontas (quadrado/retângulo, círculo, triângulo) que podem ser desenhadas e depois aumentadas/diminuídas como no Samsung Notes; modo de escrita que some em poucos segundos ou permanente; compatível com S Pen, diferenciando o toque da caneta do toque do dedo, com um modo em que dedo e caneta desenham e outro em que só a caneta desenha e o dedo apenas rola a página; o botão da caneta aciona a borracha, que apaga enquanto o botão está pressionado; screenshot. Ao ativar a extensão, as opções aparecem num menu embaixo da página, com cor, espessura (stroke) e brilho (glow). O dono quer melhorar, corrigir, padronizar e testar o código, organizar o diretório e criar README. O objetivo final é publicar como extensão do Firefox, no desktop e no Firefox Android (tablet com S Pen).

Pontos de atenção: nada de dependência externa carregada em runtime (a AMO não permite código remoto); permissões mínimas; desempenho com muitos traços; traços em iframes e em caixas roláveis; compatibilidade de eventos pointer no Firefox (desktop e Android); persistência dos desenhos por página é uma decisão a tomar com o dono.

Padrões: Makefile (`help`, `check`, `test`, `package`), verificação de cabeçalho, formatação e lint automatizados, testes com cobertura, CI, `.aidlc` com memória e backlog, README, CLAUDE.md; código, comentários, nomes e commits em inglês; interface via `_locales` (pt_BR e en).

## 1.1 Intent & stakeholders

**Intenção reescrita:** transformar o userscript de caneta em um produto de código aberto, o **Rabiscador**: extensão do Firefox (desktop e Android) para desenhar sobre qualquer página web, pensada para tablet com S Pen, publicada no GitHub e na AMO.

- **Problema:** o userscript serve a um único site, está em português, depende de código remoto (html2canvas), não tem testes e não pode ser publicado como extensão.
- **Usuários:** o dono (estudo em tablet com S Pen no Firefox Android e no desktop) e qualquer pessoa que queira anotar páginas web com caneta ou mouse.
- **Critérios de sucesso:** (1) instala no Firefox desktop e Android a partir de um `.xpi` empacotado por `make package`; (2) desenha, apaga e redimensiona formas com S Pen, dedo e mouse; (3) `make check` passa (headers, lint, tipos, testes com cobertura, `web-ext lint`); (4) aprovada pelas regras da AMO (sem código remoto, permissões mínimas, declaração de dados); (5) o dono publica sem retrabalho.
- **Não-objetivos (v1):** sincronizar entre aparelhos, rotação de formas, reconhecimento de formas, borracha parcial, iframes de outra origem com traços próprios, Chrome/Safari.
- **Partes interessadas:** dono (decide tudo, publica); usuários da loja (afetados); revisores da AMO (consultados na submissão).

### Decisões registradas com o dono (2026-12-11)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Nome e id | Rabiscador, `rabiscador@luk3rr.com` |
| D2 | Licença | AGPL-3.0-or-later |
| D3 | Manifest | MV3 (Firefox ≥ 128, desktop e Android) |
| D4 | Stack | TypeScript, esbuild, Vitest, ESLint, Prettier, web-ext (pnpm) |
| D5 | Ativação | Botão da barra e atalho, só na aba atual (`activeTab` + `scripting`) |
| D6 | Entrada | Dois modos (só caneta / dedo e caneta; mouse conta como dedo), padrão automático, escolha lembrada, botão "mão" para pausar o desenho |
| D7 | Formas | Seleção com 8 alças, mover e apagar; ferramenta Selecionar; rotação no backlog |
| D8 | Persistência | Sim, por URL (origem + caminho + query, sem `#`), limite ~5 MB, com permissão de host opcional; "esquecer esta página/tudo" |
| D9 | Screenshot | Nativo (`tabs.captureVisibleTab`); área visível e página inteira (tentar) |
| D10 | Borracha | Traço inteiro; botão da caneta apaga enquanto pressionado |
| D11 | Quadros | Só a janela de topo; caixas roláveis (e iframes de mesma origem) ancoram o traço ao conteúdo |

### Assumptions & open questions

- A1: a loja usará o resumo em inglês e em português (`_locales`); o gecko id é permanente. — confirmed: sim (D1)
- A2: a persistência (D8) exige registrar um content script dinâmico com permissão de host opcional; a ativação por `activeTab` continua sem permissão ampla. — confirmed: não (validar em 1.3 e 2.6)

## 1.3 Feasibility & Constraints

**Veredito: GO**, com um risco de plataforma a provar cedo (R1).

### Restrições

| ID | Restrição | Origem |
|---|---|---|
| C1 | Nenhum código remoto em runtime; tudo vem no pacote | regra da AMO |
| C2 | Permissões mínimas: `activeTab`, `scripting`, `storage`; `optional_host_permissions` só para persistir | D5, D8 |
| C3 | Firefox ≥ 128 (MV3 completo no Android) | D3 |
| C4 | Com bundler, a AMO exige o código-fonte e instruções de build | D4 |
| C5 | Sem dados pessoais, sem rede; declaração de coleta de dados "nenhuma" | D8, privacidade |
| C6 | Código, comentários, logs, commits em inglês; UI via `_locales` (pt_BR, en) | CLAUDE.md global |
| C7 | Sem push, sem conta/envio na AMO, perfil real do navegador intocado | pedido |

### RAID

| ID | Tipo | Item | Mitigação |
|---|---|---|---|
| R1 | Risco | Firefox Android pode reportar a S Pen como `touch` em vez de `pen` (bug 1702482 e correlatos) | Provar no emulador (`adb shell input stylus`) e no tablet do dono; indicador de "caneta detectada" e modo manual de contingência; registrar no README |
| R2 | Risco | `tabs.captureTab` com `rect` fora da área visível pode não funcionar no Android | Spike na construção; fallback: só área visível no Android |
| R3 | Risco | Ancoragem de traços persistidos em páginas dinâmicas é frágil | Guardar a âncora (rolagem da página ou seletor da caixa) e a escala; se a âncora sumir, o traço fica oculto, nunca apagado; "esquecer esta página" |
| R4 | Risco | Permissão de host opcional pode ser difícil de conceder no Android | Persistência é opcional e degrada para só memória; testar a concessão no emulador |
| R5 | Risco | Desempenho com milhares de traços | Cache em camadas (traços fixos num canvas, traço atual num segundo), recorte por viewport, índice espacial simples; teste de desempenho |
| R6 | Dependência | Firefox desktop e emulador Android disponíveis localmente (firefox, geckodriver e adb existem) | Verificar versões em 2.2 |
| A | Premissa | O dono testa no tablet real (S Pen) antes de publicar | Registrar como "não provado" se não ocorrer |

### Assumptions & open questions

- A3: a verificação de eventos de caneta no emulador usa `adb shell input stylus` e o WebDriver (ações do tipo `pen`) no desktop. — confirmed: não (provar na UNIT do walking skeleton)

## 1.4 Scope

**Dentro (v1.0):**
1. Ativar/desativar por botão da barra e atalho; barra inferior com ferramentas, cores, espessura, brilho (glow), opacidade, tinta temporária (some em N s) ou permanente.
2. Ferramentas: caneta, marca-texto, retângulo, círculo/elipse, triângulo, borracha (botão da caneta), selecionar (alças, mover, apagar), desfazer, refazer, limpar.
3. Modos de entrada: só caneta, dedo e caneta; botão mão (rolar).
4. Traços ancorados ao conteúdo (página e caixas roláveis).
5. Persistência por URL opcional com permissão de host opcional; esquecer página/tudo.
6. Screenshot (visível; página inteira se viável).
7. i18n pt_BR e en; ícones; páginas de opções mínimas (atalho, persistência, esquecer tudo).
8. Qualidade e publicação: Makefile, headers, lint, tipos, testes com cobertura, CI, README, CLAUDE.md, `.aidlc`, `web-ext build`, pacote de fonte para a AMO, textos da loja.

**Fora (backlog):** rotação e reconhecimento de formas, borracha parcial, iframes de outra origem com canvas próprio, texto, imagens coladas, exportar/importar JSON, sincronizar entre aparelhos, atalhos configuráveis, Chrome.

**Limite do MVP:** o que acima está em "Dentro"; o item 6 (página inteira) e o 5 em Android têm condição de viabilidade (R2, R4).

### Assumptions & open questions

- A4: o `base.js` é removido do repositório ao fim da migração; fica no histórico (`29d7ac8`). — confirmed: sim (pedido)

## 2.3 Requirements

### Functional

| ID | Requirement | Rationale | Acceptance criteria | Priority | Source |
|---|---|---|---|---|---|
| FR-1 | O botão da barra do navegador e o atalho ligam e desligam o Rabiscador na aba atual | Uso geral sem permissão ampla | Given uma página, When o usuário clica no botão, Then a barra aparece; clicando de novo (ou em ✕) some e o canvas é removido | Must | D5 |
| FR-2 | A barra inferior mostra ferramentas, cores, espessura, brilho, opacidade, tinta temporária, modo de entrada e ações | Pedido do dono | Given a barra aberta, Then todos os controles existem com rótulos localizados e alvos ≥ 40 px | Must | pedido |
| FR-3 | Caneta livre com cor e espessura | Escrita | Given a caneta, When arrasto, Then um traço suave aparece com a cor e a espessura escolhidas | Must | base.js |
| FR-4 | Marca-texto semitransparente sem brilho | Estudo | Given o marca-texto, Then o traço usa opacidade ≤ 0,5 e largura maior | Must | base.js |
| FR-5 | Formas: retângulo, elipse e triângulo, desenhadas por arrasto | Pedido do dono | Given uma forma, When arrasto de A a B, Then a forma ocupa a caixa AB | Must | pedido |
| FR-6 | A forma recém-desenhada fica selecionada com 8 alças; arrastar uma alça redimensiona, arrastar o corpo move, e há botão de apagar; a ferramenta Selecionar seleciona outra forma por toque; Shift mantém a proporção no desktop | Como no Samsung Notes | Given uma forma selecionada, When arrasto a alça do canto, Then a caixa muda e a forma se redesenha na nova caixa, sem perder a ancoragem | Must | D7 |
| FR-7 | Borracha: ferramenta e botão lateral da caneta; apaga o traço inteiro tocado enquanto o botão estiver pressionado | Pedido do dono | Given um traço, When a caneta com o botão toca nele, Then o traço some; ao soltar o botão, a caneta volta a desenhar | Must | D10 |
| FR-8 | Desfazer, refazer e limpar tudo cobrem desenhar, apagar, mover e redimensionar | Correção de erros | Given qualquer ação, When desfazer, Then o estado anterior volta; refazer o reaplica | Must | pedido |
| FR-9 | Tinta temporária: o traço some após N segundos (1–15) com fade; o modo permanente é o padrão | Pedido do dono | Given tinta temporária com N=3, Then o traço some em ~3 s e não entra em desfazer nem na persistência | Must | pedido |
| FR-10 | Modo de entrada "só caneta" (dedo rola, caneta desenha) e "dedo e caneta" (ambos desenham; mouse conta como dedo); botão mão pausa o desenho para rolar; padrão automático e escolha lembrada | Pedido do dono | Given "só caneta", When o dedo arrasta, Then a página rola e nada é desenhado; Given "dedo e caneta", Then dedo e caneta desenham e o mouse também | Must | D6 |
| FR-11 | O arrasto da caneta nunca rola a página nem dispara clique, menu de contexto ou seleção de texto no meio de um traço | Escrita limpa | Given o modo ligado, When a caneta desenha sobre um link, Then o link não é aberto | Must | base.js |
| FR-12 | O traço fica ancorado ao conteúdo: segue a rolagem da página, de caixas roláveis e de iframes de mesma origem; some junto da caixa quando ela sai da tela | Pedido do dono | Given um traço, When a página rola, Then o traço permanece sobre o mesmo ponto do conteúdo | Must | D11 |
| FR-13 | Persistência por URL (origem + caminho + query, sem `#`): reabrir a página restaura os desenhos, com permissão de host opcional pedida ao ligar "Salvar na página" | Pedido do dono | Given "Salvar" ligado, When a página é recarregada, Then os desenhos voltam; sem a permissão, o recurso fica desligado e o desenho continua só em memória | Must | D8 |
| FR-14 | "Esquecer esta página" e "Esquecer tudo" apagam os dados guardados e pedem confirmação | Privacidade | Given desenhos salvos, When esqueço a página, Then o armazenamento daquela chave é removido | Must | D8 |
| FR-15 | Screenshot da área visível com os traços, salvo como PNG com nome com data | Pedido do dono | Given traços na tela, When aciono a câmera, Then um PNG com a página e os traços (sem a barra) é baixado | Must | D9 |
| FR-16 | Screenshot da página inteira quando o navegador permitir | Pedido do dono | Given a opção página inteira, Then o PNG cobre a altura total (ou o recurso fica indisponível com aviso) | Should | D9 |
| FR-17 | Ferramenta, cores, larguras, opacidades, brilho, segundos, modo e persistência ligada são lembrados entre sessões | Conforto | Given ajustes, When reabro a extensão, Then os valores voltam | Must | base.js |
| FR-18 | Indicador de "caneta detectada" e modo manual de contingência quando o navegador reportar a caneta como toque | Risco R1 | Given a 1ª caneta, Then o indicador acende; no modo de contingência o toque com contato pequeno ou o botão desenham como caneta | Should | R1 |
| FR-19 | Interface localizada em pt_BR e en via `_locales`, usando o idioma do navegador | Pedido do dono | Given o navegador em pt-BR, Then todos os textos aparecem em português; outro idioma cai em en | Must | pedido |
| FR-20 | Cor personalizada além da paleta | Conforto | Given o seletor de cor, Then qualquer cor pode ser escolhida | Should | base.js |

### Non-functional

| ID | Category | Measurable target | Verification | Source |
|---|---|---|---|---|
| NFR-1 | Permissões | `manifest.json` declara só `activeTab`, `scripting`, `storage` e `optional_host_permissions`; nenhuma permissão de host no momento da instalação | teste lê o manifesto; `web-ext lint` sem erros | D5, C2 |
| NFR-2 | Código remoto | Nenhuma URL `http(s)` carregada em runtime; nenhum `eval` ou `new Function` | teste varre o pacote final; `web-ext lint` | C1 |
| NFR-3 | Privacidade | Nenhuma requisição de rede; dados só em `storage.local`; `data_collection_permissions` = nenhum | integração observa que nenhuma rede é usada; README e ficha da loja | C5 |
| NFR-4 | Desempenho | Com 2.000 traços de 100 pontos cada, o redesenho de um quadro leva ≤ 16 ms (p95) e o traço atual não aciona redesenho dos fixos | teste de desempenho em Vitest (relógio) e medição no Firefox | R5 |
| NFR-5 | Latência | O ponto da caneta aparece no quadro seguinte; eventos coalescidos são usados | teste de integração e verificação manual no tablet | pedido |
| NFR-6 | Compatibilidade | Firefox ≥ 128 desktop e Android; eventos pointer; sem APIs só do Chrome | `strict_min_version`, teste no Firefox 159 e emulador | C3 |
| NFR-7 | Acessibilidade | Botões com `aria-label`/`title` localizados, alvo ≥ 40 px, foco por teclado, atalhos no desktop, contraste AA, temas claro e escuro | teste de DOM e revisão manual | pedido |
| NFR-8 | Qualidade | Prettier, ESLint (0 avisos), `tsc --noEmit` estrito, cobertura ≥ 80% de linhas e funções no núcleo, cabeçalho em todo arquivo | `make check` | 2.2 |
| NFR-9 | i18n | As chaves de `pt_BR` e `en` são idênticas e todo texto da UI usa `i18n.getMessage` | teste de paridade e varredura de literais | FR-19 |
| NFR-10 | Isolamento | A UI vive em shadow DOM; a extensão não altera estilos nem eventos da página fora dos desenhos | teste de integração com página de estilo hostil | pedido |
| NFR-11 | Reprodutibilidade | O `.xpi` e o zip do fonte saem de `make package` com build determinístico e instruções para a AMO | `make package` duas vezes gera o mesmo conteúdo | C4 |
| NFR-12 | Armazenamento | A persistência para de salvar acima de ~5 MB, avisa o usuário e nunca corrompe o que já foi salvo | teste do repositório de armazenamento | D8 |
| NFR-13 | Licenciamento | Toda dependência de runtime tem licença compatível com AGPL-3.0; relatório gerado | `make licenses` | D2 |

### Constraints · Out of scope · Glossary

- **Restrições:** C1–C7 (1.3). **Fora:** ver 1.4 e `backlog.md`.
- **Glossário:** *traço* (stroke): um desenho livre ou uma forma; *âncora*: o referencial do conteúdo (página ou caixa rolável) em que as coordenadas do traço são guardadas; *tinta temporária*: traço que some sozinho; *brilho* (glow): sombra colorida ao redor; *alça*: ponto de redimensionamento de uma forma selecionada; *modo mão*: pausa o desenho para rolar.

### Assumptions & open questions

- A7: a tinta temporária não persiste e não entra em desfazer. — confirmed: não
- A8: o atalho padrão é `Alt+Shift+R` no desktop; configurável pelo navegador (`about:addons`). — confirmed: não

## 2.4 User stories

Personas: **Aline**, estudante com tablet e S Pen no Firefox Android; **Davi**, usuário de desktop com mouse ou mesa digitalizadora.

| ID | História | FRs | Aceite principal |
|---|---|---|---|
| US-1 | Como Aline, quero ligar o Rabiscador em qualquer página para anotar sem instalar nada além da extensão | FR-1, FR-2, FR-17 | Given a página, When ligo, Then a barra aparece e minhas preferências voltam |
| US-2 | Como Aline, quero escrever com a S Pen enquanto o dedo só rola, para não borrar a página ao rolar | FR-3, FR-10, FR-11, FR-18 | Given "só caneta", When rolo com o dedo, Then nada é desenhado; When escrevo com a caneta, Then a página não rola |
| US-3 | Como Aline, quero escolher dedo e caneta quando estou sem a caneta | FR-10 | Given "dedo e caneta", When o dedo arrasta, Then desenha; a mão pausa e o dedo rola |
| US-4 | Como Aline, quero trocar cor, espessura e brilho rapidamente | FR-2, FR-3, FR-4, FR-20 | Given a barra, When mudo cor e brilho, Then o próximo traço usa os valores e a prévia reflete |
| US-5 | Como Aline, quero desenhar formas e depois aumentar ou diminuir, como no Samsung Notes | FR-5, FR-6, FR-8 | Given uma forma desenhada, When arrasto uma alça, Then ela muda de tamanho e desfazer a devolve |
| US-6 | Como Aline, quero apagar com o botão da caneta | FR-7, FR-8 | Given a caneta com o botão apertado, When passo sobre um traço, Then ele some; solto o botão e volto a escrever |
| US-7 | Como Davi, quero tinta que some sozinha ou permanente | FR-9 | Given tinta temporária, Then o traço some em N s; permanente fica até eu apagar |
| US-8 | Como Aline, quero que os desenhos acompanhem o texto ao rolar e voltem quando eu reabrir a página | FR-12, FR-13, FR-14 | Given um traço, When rolo ou recarrego (com "Salvar" ligado), Then ele continua sobre o mesmo conteúdo |
| US-9 | Como Davi, quero guardar uma imagem da página com as anotações | FR-15, FR-16 | Given anotações, When tiro o screenshot, Then recebo um PNG sem a barra |
| US-10 | Como usuário em português ou inglês, quero a interface no meu idioma | FR-19 | Given o navegador em pt-BR, Then tudo em português |

Cobertura FR ↔ US: FR-1..FR-20 aparecem em ao menos uma história; cada história cita ≥ 1 FR (matriz completa no phase-check).

### Assumptions & open questions

- A9: gestos de dois dedos (zoom/rolagem) no modo "dedo e caneta" são do navegador; só o toque de um dedo desenha (quando há 2 ponteiros, o desenho em andamento é cancelado). — confirmed: não
