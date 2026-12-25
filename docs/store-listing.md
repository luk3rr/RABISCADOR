# Store listing (version 0.1.2)

Text to paste into the AMO listing ("Edit Product Page"). Everything below describes what exists in 0.1.2 and what was tested (see "Not proven yet" at the end of this file). Paragraphs are one line each, so they paste into the forms without broken lines.

**Name:** Rabiscador
**Add-on URL (slug):** `rabiscador`
**Categories (at most two; Firefox desktop and Firefox for Android):** Other.
**License:** GNU Affero General Public License v3.0 or later (choose "Other" and paste the link
`https://www.gnu.org/licenses/agpl-3.0.html`, or pick the AGPL entry if the form lists it).
**Support site:** the GitHub repository `https://github.com/luk3rr/RABISCADOR`.
**Support email:** the owner chooses (it is shown publicly on the listing).
**Homepage:** `https://github.com/luk3rr/RABISCADOR`.

## Summary (max 250 characters)

**en:** Draw over any web page with a pen, finger or mouse. Pen, highlighter, resizable shapes, eraser, selection, temporary ink and screenshot. No account, no network: your drawings stay on your device.

**pt-BR:** Desenhe sobre qualquer página com caneta, dedo ou mouse. Caneta, marca-texto, formas redimensionáveis, borracha, seleção, tinta temporária e captura de tela. Sem conta e sem rede: seus desenhos ficam no seu aparelho.

## Description (en)

Rabiscador puts a drawing layer over the page you are reading. Strokes stay attached to the content: they scroll with the text, with scrollable boxes and with same-origin frames, instead of being painted on the screen.

What you can do

- Draw with the pen, the highlighter (wide, see-through), rectangle, circle and triangle.
- Erase with the Eraser button. Tap it again to go back to the previous tool.
- Select shapes to move them or resize them with eight handles. A blue dot at the centre of the selected shape drags it.
- Select by area: with the Select tool, drag over empty space and everything that fits inside the box is selected, to move or delete at once.
- Pick the colour, width, opacity and glow in the bar. Ink can be temporary (it fades after the seconds you choose) or permanent.
- Use a pen or a finger: in "Pen only" mode the finger scrolls the page and the pen draws. "Automatic" switches to "Pen only" when the browser reports a pen. "Pen and finger" lets both draw.
- Screenshot the visible area or the whole page with your drawings on top, saved as PNG. On desktop a very long page is saved as several images; on Android it is one image, scaled down as much as needed.
- Undo, redo, delete the selection, clear everything, and pause drawing to scroll.
- Reload without losing your place: the first time you press the toolbar button, Firefox asks once for permission to run on all sites; this permission is optional, and if you allow it the bar comes back by itself after a reload or on another page of the same site. If you refuse, everything else works, but the bar is off after each reload.
- Save per page (optional): with "Save the drawings of this page" on, the drawings of that page come back when you turn Rabiscador on again. Each page can be forgotten separately, and the options page can forget all of them.

Your data stays with you

- No account, no server and no network code: nothing leaves your device.
- Settings and saved drawings live only in the browser's local storage on your device.
- The extension is open source (AGPL-3.0-or-later). The source and the build steps are on GitHub.

On tablets (Firefox for Android)

Open the Firefox menu, Extensions, then "Toggle Rabiscador on this page". Firefox for Android does not report the side button of the S Pen, so the button cannot erase there: use the Eraser button in the bar instead.

Limits

- It draws on the top page and on frames of the same site; frames from other sites are not drawn on.
- A whole-page screenshot shows boxes with their own scroll as they are on screen, and very long or endless pages are cut.
- Pages that Firefox does not let extensions run on (for example about: pages and the add-ons site) cannot be drawn over.

## Descrição (pt-BR)

O Rabiscador põe uma camada de desenho sobre a página que você está lendo. Os traços ficam presos ao conteúdo: rolam junto com o texto, com caixas roláveis e com quadros da mesma origem, em vez de ficarem pintados na tela.

O que dá para fazer

- Desenhar com a caneta, o marca-texto (traço largo e transparente), retângulo, círculo e triângulo.
- Apagar com o botão Borracha. Toque nele de novo para voltar à ferramenta anterior.
- Selecionar formas para mover ou redimensionar com oito alças. Uma bolinha azul no centro da forma selecionada serve para arrastá-la.
- Selecionar por área: com a ferramenta Selecionar, arraste sobre um espaço vazio e tudo que couber inteiro na caixa é selecionado, para mover ou apagar de uma vez.
- Escolher cor, espessura, opacidade e brilho na barra. A tinta pode ser temporária (some depois dos segundos que você escolher) ou permanente.
- Usar caneta ou dedo: no modo "Só caneta" o dedo rola a página e a caneta desenha. O modo "Automático" passa a "Só caneta" quando o navegador informa uma caneta. "Caneta e dedo" deixa os dois desenharem.
- Capturar a área visível ou a página inteira, com os desenhos por cima, em PNG. No computador, uma página muito longa sai em várias imagens; no Android, sai em uma só, reduzida o quanto for preciso.
- Desfazer, refazer, apagar a seleção, limpar tudo e pausar o desenho para rolar a página.
- Recarregar sem perder o lugar: na primeira vez que você aperta o botão da barra, o Firefox pergunta uma vez se a extensão pode rodar em todos os sites; essa permissão é opcional e, se você permitir, a barra volta sozinha depois de recarregar ou em outra página do mesmo site. Se você negar, o resto funciona, mas a barra fica desligada a cada recarga.
- Salvar por página (opcional): com "Salvar os desenhos desta página" ligado, os desenhos da página voltam quando você liga o Rabiscador de novo. Cada página pode ser esquecida em separado, e a página de opções esquece todas.

Seus dados ficam com você

- Sem conta, sem servidor e sem código de rede: nada sai do seu aparelho.
- As configurações e os desenhos salvos ficam só no armazenamento local do navegador, no aparelho.
- A extensão é de código aberto (AGPL-3.0-or-later). O código e os passos de compilação estão no GitHub.

Em tablets (Firefox para Android)

Abra o menu do Firefox, Extensões, e toque em "Ligar ou desligar o Rabiscador nesta página". O Firefox para Android não informa o botão lateral da S Pen, então ele não apaga: use o botão Borracha da barra.

Limites

- Desenha na página principal e em quadros do mesmo site; quadros de outros sites não recebem desenho.
- A captura da página inteira mostra as caixas com rolagem própria como estão na tela, e páginas longas demais ou sem fim são cortadas.
- Páginas em que o Firefox não deixa extensões rodarem (por exemplo as `about:` e o site de extensões) não podem receber desenho.

## Screenshots (upload order; PNG, 1280x800, in `store/`)

1. `01-toolbar-pen-highlighter.png`: the bar, pen, highlighter and a stroke with glow over a page.
2. `02-shapes.png`: rectangle, circle and triangle.
3. `03-select-resize-grip.png`: a selected shape with the eight handles and the centre dot.
4. `04-area-selection.png`: selecting by area with the box.
5. `05-settings.png`: the settings panel (width, glow, opacity, temporary ink, input mode, save per page).

Captions (optional): the same sentences as the list above. Made from the real build in Firefox, over
a neutral local page (an invented article), with a mouse; nothing personal is in the images.

## Release notes for 0.1.2 (en-US)

```
New: capture the whole page, with your drawings on top. The camera button now lets you choose between the visible area and the whole page.

On desktop, a very long page is saved as several PNG images; on Android it is one image, scaled down as needed. Boxes with their own scroll appear as they are on screen. No new permissions.
```

## Release notes for 0.1.2 (pt-BR)

```
Novidade: capture a página inteira, com os seus desenhos por cima. O botão da câmera agora deixa escolher entre a área visível e a página inteira.

No computador, uma página muito longa é salva em várias imagens PNG; no Android, em uma só, reduzida o quanto for preciso. Caixas com rolagem própria aparecem como estão na tela. Nenhuma permissão nova.
```

## Not proven yet

- A real S Pen on the owner's tablet was exercised only for the parts listed in
  `docs/android-validation.md` and `docs/owner-checklist.md`; the side button is not reported by
  Firefox for Android (so nothing here promises it).
- Samsung Internet and other browsers are not supported (Firefox only).
- Minimum Firefox 140 (desktop) and 142 (Android) come from the data declaration in the manifest;
  only Firefox 159 desktop and Firefox 162 Android were run.
