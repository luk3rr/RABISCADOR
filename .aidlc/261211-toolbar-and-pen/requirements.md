# Requisitos — toolbar-and-pen (profile: melhoria + bugfix, proporcional)

## Pedido original (feedback do dono após testar no SM-X620 com a S Pen)

1. Ícones padronizados: hoje emojis e símbolos simples misturados.
2. A borracha deve ter ícone de borracha; a lixeira fica para "apagar a forma selecionada" e "limpar tudo".
3. Mover retângulo, círculo e triângulo segurando no centro e arrastando.
4. Não ficou claro o que fazem Selecionar, câmera/imagem e mão.
5. BUG: o botão lateral da S Pen não apaga no tablet real.
6. (Adicionado depois) Recarregar a página (F5) não pode desligar a extensão.

## Decisões do dono (chat)

- D1 (item 3): ponto de arraste no centro **só da forma selecionada**; funciona direto em qualquer
  ferramenta, sem trocar para Selecionar. A borracha e o botão da S Pen vencem (apagam).
- D2 (item 4): **sem rótulos fixos**; todo botão da barra mostra um aviso curto (toast, 2 s) ao ser tocado,
  já que o tablet não tem tooltip.
- D3 (item 4): **um botão de captura só, em todo lugar** (área visível). O botão de página inteira sai da barra.
- D4 (item 5): tablet autorizado para medir; o dono segura a S Pen quando for pedido.
- D5 (item 6): a barra volta sozinha em **qualquer página do mesmo site** da aba; outro site desliga;
  permissão opcional "todos os sites" pedida **uma vez, ao ligar pela primeira vez** (se negar, funciona
  como hoje e não pergunta de novo; reativável nas opções); a anotação "estava ligado" vale **só na sessão**
  (`storage.session`, por aba, apagada ao fechar a aba ou desligar), nada novo em disco.

## Requisitos

- FR-20 Conjunto único de ícones SVG inline (traço simples, `currentColor`), sem fonte/imagem externa; `title` e `aria-label` mantidos.
- FR-21 Ícones distintos: borracha (ferramenta), lixeira (apagar forma selecionada), lixeira com marca (limpar tudo).
- FR-22 Forma selecionada mostra um ponto no centro; arrastá-lo move a forma em qualquer ferramenta menos a borracha; botão da caneta apaga.
- FR-23 Tocar em um botão da barra mostra o nome/função num aviso curto (pt_BR e en).
- FR-24 Um único botão de captura (área visível).
- FR-25 Botão lateral da S Pen: medido no aparelho, o Firefox 162 não informa o botão (ver docs/android-validation.md). Decisão: o botão Borracha da barra alterna (tocar de novo volta à ferramenta anterior); o motor ainda apaga com botões 2/3/32/33. Diagnóstico atrás da opção "set_diagnostics".
- FR-26 Recarregar a página mantém a barra (e restaura o desenho se "salvar esta página" estiver ligado), conforme D5.
- FR-27 Seleção por área: com Selecionar, arrastar em espaço vazio seleciona tudo que estiver inteiro dentro (formas e traços); mover/apagar o grupo é um único passo do desfazer.
- FR-28 Rabiscar muito não trava: decimação de pontos, pintura incremental da camada viva e do item confirmado.
- FR-29 Seta de minimizar aponta para a esquerda e a de expandir para a direita (a barra vai para o canto esquerdo).

## Fora de escopo

Rotação de formas, captura da página inteira na barra (código mantido, fora da interface: BL-11).
