# Rabiscador

Draw and write over any web page with a pen, finger or mouse. A Firefox extension for desktop and
Firefox for Android, built for tablets with an S Pen. Portuguese version below.

## Features

- Pen, highlighter-style glow, shapes (rectangle, circle, triangle), eraser and selection.
- Shapes can be selected, moved and resized with eight handles after drawing.
- Drawings are anchored to the page content: they scroll with the text (and with scrollable boxes
  and same-origin frames), they are not painted on the screen.
- Colors, stroke width and glow in a bottom toolbar; temporary (fading) or permanent ink.
- S Pen aware: the barrel button erases while pressed; "pen only" mode lets the finger scroll.
  "Automatic" mode switches to pen only once a pen is seen.
- Screenshot of the visible area or of the whole page, with the drawings on top (PNG download).
- Optional per-page saving, restored when you turn the extension on again. Everything stays on the
  device; the extension has no network code. See [`docs/privacy.md`](docs/privacy.md).

Click the toolbar button (on Android: Menu > Extensions > "Toggle Rabiscador on this page") or press
`Alt+Shift+R`.

## Permissions

`activeTab`, `scripting` and `storage`. The extension only touches the tab you activate it on. An
optional all-sites permission is asked from the options page, and only to restore saved drawings
automatically when a page opens.

## Development

```sh
make install        # dependencies (pnpm)
make help           # every command
make check          # headers, format, lint, types, unit tests with coverage, web-ext lint
make test-firefox   # WebDriver tests in a real Firefox with a throwaway profile
make package        # .xpi and AMO source zip into web-ext-artifacts/, with a package check
make run            # open Firefox with the extension in a throwaway profile
make test-android   # stylus/finger script on an adb device (semi-automatic)
make licenses       # licenses of the development dependencies
```

Architecture: [`docs/architecture.md`](docs/architecture.md). Real-tablet checklist:
[`docs/owner-checklist.md`](docs/owner-checklist.md). Publishing:
[`docs/publishing.md`](docs/publishing.md).

License: AGPL-3.0-or-later (see `LICENSE`).

---

# Rabiscador (pt-BR)

Desenhe e escreva sobre qualquer página com caneta, dedo ou mouse. Extensão para Firefox
(computador e Android), pensada para tablets com S Pen.

## Recursos

- Caneta, brilho, formas (retângulo, círculo, triângulo), borracha e seleção.
- As formas podem ser selecionadas, movidas e redimensionadas com oito alças depois de desenhadas.
- Os desenhos ficam ancorados ao conteúdo: rolam junto com o texto (e com caixas roláveis e quadros
  da mesma origem).
- Cor, espessura e brilho numa barra inferior; tinta temporária (some sozinha) ou permanente.
- Reconhece o S Pen: o botão da caneta apaga enquanto pressionado; no modo "só caneta" o dedo rola
  a página. O modo "Automático" passa a só caneta ao detectar uma caneta.
- Captura da área visível ou da página inteira, com os desenhos por cima (PNG).
- Salvamento opcional por página, restaurado ao ligar a extensão. Tudo fica no aparelho; a extensão
  não tem código de rede.

Clique no botão da barra (no Android: Menu > Extensões > "Ligar ou desligar o Rabiscador nesta página")
ou use `Alt+Shift+R`.

## Desenvolvimento

Os mesmos comandos `make` acima. Código, comentários e commits em inglês; textos da interface em
`src/_locales` (`en` e `pt_BR`).

Licença: AGPL-3.0-or-later (veja `LICENSE`).
