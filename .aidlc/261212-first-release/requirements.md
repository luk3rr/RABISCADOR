# Requisitos — first-release (release)

## Pedido original

Preparar a primeira versão (0.1.0) para enviar à AMO. O dono já está na página de envio de nova
extensão listada e envia o `.xpi` e o `.zip` do código-fonte por conta própria; precisa dos arquivos
logo. Depois: ficha (en e pt-BR) fiel ao que existe, capturas de tela do build real, política de
privacidade conferida contra o código e passos reais de publicação.

## Requisitos

- R1. Versão 0.1.0 na fonte única (`package.json`, copiada para `dist/manifest.json` pelo build);
  id gecko, `strict_min_version` (140 desktop, 142 Android), `data_collection_permissions` e
  permissões conferidos; `web-ext lint` sem avisos.
- R2. `docs/store-listing.md` descreve só o que existe e foi provado: botão Borracha que alterna (o
  botão lateral da S Pen não é informado pelo Firefox do tablet), ícones, formas redimensionáveis,
  seleção por área, captura única, barra que volta ao recarregar, salvamento por página, permissão
  de todos os sites pedida uma vez e opcional. Nada de S Pen real ou Samsung Internet prometidos.
- R3. `docs/amo-reviewer-notes.md` e `docs/privacy.md` batem com o código (justificativa de cada
  permissão, o script `restore.js`).
- R4. Capturas 1280x800 em `store/`, geradas do build real sobre página neutra, sem nada pessoal;
  nenhuma imagem com a barra antiga (`store/drawing.png` removido).
- R5. `docs/publishing.md` com os passos reais (lista pública, assinatura não listada, chaves da API
  sem gravá-las, campo a campo, tag depois do envio).
- R6. `make check && make package && make test-firefox` passa; o zip do código-fonte reconstrói o
  mesmo pacote (conteúdo idêntico).

## Decisões

- D1. O `.xpi` não é bit a bit reprodutível (datas no arquivo); a conferência compara o conteúdo.
- D2. `make store-shots` entra no projeto para regenerar as capturas (Firefox + ImageMagick); a
  captura é feita em 1440x900 e reduzida a 1280x800 para a barra caber numa linha.
- D3. `scripts/check-package.sh` e `scripts/source-zip.sh` não exigem mais um checkout git, para
  `make package` rodar a partir do zip de código-fonte (o passo do zip é pulado lá).
- D4. A tag `v0.1.0` só depois do envio à AMO e com autorização do dono.
