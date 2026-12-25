# Design — full-page-capture

## Medições (2026-12-25; Firefox 159 desktop, Firefox 162.0.2 no emulador Android; build de teste)

- Recorte além da tela funciona nos dois: Android até 2560x24000 px; desktop até 1366x40000 px.
- `tabs.captureVisibleTab` aceita o mesmo `rect` (medido no Android) — conferir no desktop na construção.
- A partir de uma rolagem no meio da página, o cabeçalho fixo sai no meio da imagem; do topo, uma vez só.
- Imagens/blocos preguiçosos que nunca apareceram saem em branco.

## ADR-1 Captura nativa com recorte, sem costura

Costurar exigiria rolar e fotografar tela a tela, esconder elementos fixos e respeitar o limite de chamadas.
A captura nativa renderiza qualquer recorte do documento de uma vez. Escolhida.

## ADR-2 `captureVisibleTab` no lugar de `captureTab`

`captureTab` exige `<all_urls>` (opcional na extensão); é a causa provável da falha vista em 11/12 (hipótese).
`captureVisibleTab` com `rect` vale com `activeTab`. Provar com o pacote publicável, sem a permissão opcional.

## ADR-3 Uma imagem só no Android

Medido no emulador: com o "Baixar arquivo?" aberto, o Firefox descarta o download seguinte. No Android o plano pede
uma imagem só (escala reduzida). A plataforma vem de `runtime.getPlatformInfo` no background, porque o tablet se
apresenta como computador ("site para computador").

## Fluxo

1. Esconder barra e desenhos da tela; guardar a rolagem.
2. Percorrer a página de tela em tela esperando as imagens (teto de tempo e de altura).
3. Voltar ao topo, medir o documento, planejar as partes (`src/shared/screenshot.ts`, puro).
4. Para cada parte: capturar o recorte, pintar os desenhos deslocados, codificar e baixar.
5. Restaurar rolagem, barra e desenhos (`finally`).

Partes: altura = o que cabe em 16384 px de lado e 100 M px na escala da tela; no máximo 10 partes.
Página que cresce durante o passo 2: considerar no máximo o dobro da altura inicial.

## Riscos

- R1: no Android o Firefox pode perguntar "Baixar?" a cada parte, ou mostrar só a última. Testar; se falhar,
  voltar ao dono antes de mudar o formato.
- R2: memória no tablet ao compor imagens grandes; testar no emulador, o tablet real fica com o dono.
- R3: sites com rolagem animada ou `scroll-snap` podem resistir à rolagem programática.
