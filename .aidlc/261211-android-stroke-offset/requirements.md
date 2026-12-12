# Requisitos — android-stroke-offset (bugfix)

## Original request

Corrigir o deslocamento do traço no Firefox Android. Bug relatado pelo dono, testando no tablet
(SM-X620, S Pen): com a página no topo, o traço sai mais abaixo do que a bolinha de hover da caneta;
ao rolar a página para baixo, o que foi escrito se desloca para outra posição; a partir do ponto em
que os controles do Firefox no topo somem, a escrita sai no lugar certo. Hipótese do bot (a
confirmar): `src/content/renderer.ts` usa CSS `100vw`/`100vh` no canvas, mas o buffer vem de
`innerWidth/innerHeight * devicePixelRatio` e só é refeito em `resize`.

## Causa confirmada (medição no emulador, Firefox 162, AVD `tablet`, dpr 2)

| Estado da barra do Firefox | `innerHeight` | caixa de `100vh` | `visualViewport.height` |
| -------------------------- | ------------- | ---------------- | ----------------------- |
| visível                    | 624           | 744              | 624                     |
| recolhida (após rolar)     | 744           | 744              | 744                     |

Com a barra visível o canvas (CSS 744 px, buffer 624×2) é esticado 744/624 = 1,19× na vertical: um
ponto em `clientY` é desenhado em `clientY × 1,19`. O erro cresce com a altura e some quando a barra
recolhe. Com a extensão real e um traço de stylus em y=1000 px de tela: barra visível, traço em
1136,5 px (erro de +136,5 px); barra recolhida, 999,5 px. O traço já escrito "pula" quando a barra
recolhe porque o canvas muda de escala. `visualViewport` e iframes não participam da causa (os
`clientX/clientY` já são relativos ao viewport visível; as caixas rolláveis usam o mesmo mapeamento).

## Escopo

- Canvas dimensionado em px CSS a partir de `innerWidth/innerHeight`, buffer = CSS × ratio.
- Refazer em `resize`, `visualViewport.resize` e `scroll` (só se as medidas mudarem).
- Fora de escopo: nada além do dimensionamento (barra inferior e screenshot usam a mesma geometria
  e passam a ficar corretas sem mudança própria).
