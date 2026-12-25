# Backlog de intents

Ideias de intents futuras do Rabiscador que ficaram fora do escopo de uma intent em andamento. Não são compromissos: cada item vira uma intent (`/ai-dlc`) quando o dono decidir. Regra do projeto: toda ideia futura entra neste arquivo (`memory/project.md`).

Prioridade em MoSCoW. Situação: `Aberto`, `Em intent` (com a pasta) ou `Feito`.

| ID | Ideia | Origem | Prioridade | Situação | Observações |
|---|---|---|---|---|---|
| BL-1 | Rotação de formas (alça de girar) | 261211-firefox-extension, 1.4 | Could | Aberto | Formas e borracha precisam tratar ângulo |
| BL-2 | Reconhecimento de forma (segurar a caneta e a forma vira perfeita) | 261211-firefox-extension, 1.4 | Could | Aberto | Como no Samsung Notes |
| BL-3 | Borracha parcial (divide o traço) | 261211-firefox-extension, 1.4 | Could | Aberto | Afeta desfazer e persistência |
| BL-4 | Canvas por iframe de outra origem (allFrames) | 261211-firefox-extension, 1.4 | Could | Aberto | Barra só no topo; coordenação entre quadros |
| BL-5 | Exportar e importar desenhos em JSON | 261211-firefox-extension, 1.4 | Could | Aberto | |
| BL-6 | Texto e imagens sobre a página | 261211-firefox-extension, 1.4 | Could | Aberto | |
| BL-7 | Atalhos de teclado configuráveis e mais ferramentas (seta, linha) | 261211-firefox-extension, 1.4 | Could | Aberto | |
| BL-8 | Versão para Chrome/Edge | 261211-firefox-extension, 1.4 | Won't (por ora) | Aberto | Manifest V3 já facilita |
| BL-9 | CSP estrita da página: a barra usa `<style>` no shadow root; testar numa página com `style-src` estrito e trocar por adoptedStyleSheets se bloquear | 261211-firefox-extension, UNIT-4 | Should | Feito | Corrigido na UNIT-8: adoptedStyleSheets + teste em página com CSP estrita |
| BL-10 | Firefox mínimo real (140) e latência (NFR-5/6) não medidos; testar com mais de uma versão disponível | 261211-firefox-extension, UNIT-8 | Could | Aberto | Só o Firefox 159 está instalado |
| BL-11 | Captura da página inteira: botão removido da barra (decisão do dono), código mantido e testado via gancho | 261211-toolbar-and-pen, D3 | Could | Feito | 261225-full-page-capture: menu na câmera, `captureVisibleTab` com `rect`; ainda não publicado |
| BL-12 | Segurar a caneta parada por 0,6 s para apagar (alternativa ao botão lateral, que o Firefox não informa) | 261211-toolbar-and-pen, FR-25 | Could | Aberto | |
| BL-13 | Testar o botão da S Pen no Samsung Internet; abrir bug no Firefox sobre o botão lateral | 261211-toolbar-and-pen, FR-25 | Could | Aberto | |
| BL-14 | Redimensionar e girar um grupo selecionado; selecionar traço livre por toque | 261211-toolbar-and-pen, FR-27 | Could | Aberto | |
| BL-15 | Pacote `.xpi` reprodutível bit a bit (datas fixas no zip) para o hash bater entre o build local e o da CI/AMO | 261212-first-release, D1 | Could | Aberto | Hoje só o conteúdo é idêntico |
| BL-16 | Instalar o `.xpi` assinado não listado no Firefox para Android (coleção própria ou Nightly) e documentar | 261212-first-release | Could | Aberto | Não verificado |
| BL-17 | Captura da página inteira: expandir caixas com rolagem própria | 261225-full-page-capture, D4 | Could | Aberto | Hoje saem como aparecem, com aviso |
| BL-18 | Publicar a versão com a captura de página inteira (versão nova, AMO, tag) | 261225-full-page-capture | Should | Em andamento | 0.1.2 preparada; falta o envio à AMO (dono) e a tag |
| BL-19 | No Android, salvar páginas muito longas em partes com um toque por parte, sem perder nitidez | 261225-full-page-capture, R1 | Could | Aberto | Hoje é uma imagem reduzida (D5) |

## Como usar

- Ao fechar o escopo de uma intent, o que ficou de fora e vale lembrar entra aqui com um ID `BL-n` novo (nunca reaproveitar IDs).
- Ao abrir uma intent a partir de um item, trocar a situação para `Em intent: <pasta>` e, ao concluir, para `Feito`.
- Itens descartados ficam com a situação `Descartado` e o motivo nas observações.
