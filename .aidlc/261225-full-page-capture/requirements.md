# Requisitos — full-page-capture (profile: melhoria, proporcional)

## Original request

> quero ter um modo de registrar uma foto de toda extensão da página, não somente da que está mostrando na tela

## Contexto encontrado no código

- A captura da página inteira já existe (`tabs.captureTab` com `rect` + desenhos pintados por cima), sem botão
  desde a decisão D3 da intent 261211-toolbar-and-pen (BL-11); só o gancho de teste a aciona.
- No Firefox para Android o `captureTab` com `rect` não está disponível e cai na área visível
  (`docs/android-validation.md`).
- Páginas acima do limite de canvas (16384 px de lado, 100 M px) são cortadas, com aviso.

## Decisões do dono (2026-12-25)

- D1: o botão câmera abre um menu com "Área visível" e "Página inteira" (continua um botão só).
- D2: funciona também no Android. (O dono autorizou costurar pedaços se o caminho direto falhasse.)
- D3: página maior que o limite de uma imagem sai em vários PNGs, sem perda de nitidez.
- D5 (revê D3 no Android): o teste no emulador mostrou que o Firefox salva só a primeira parte (R1); o dono
  escolheu imagem única reduzida no Android.
- D4: caixas com rolagem própria saem como aparecem; se o site só rola dentro de uma caixa, avisar. Expandir: backlog.

## Requisitos

- FR-30 Tocar na câmera abre um menu com as duas capturas; tocar fora, em outro botão ou de novo na câmera fecha.
- FR-31 "Página inteira" gera PNG cobrindo toda a altura e largura do documento, com os desenhos na posição certa
  (inclusive os fora da tela), sem a barra e sem alças de seleção.
- FR-32 Elementos fixos e sticky aparecem uma única vez (a captura é feita a partir do topo).
- FR-33 Antes da captura, a página é percorrida para carregar conteúdo preguiçoso; a posição de rolagem do
  usuário é restaurada no fim, mesmo em caso de erro.
- FR-34 Acima do limite de uma imagem: no computador, partes numeradas (`...-part1of3.png`), sem sobreposição nem
  buraco; no Android, um PNG só com a escala reduzida (piso 0,25; acima disso corta e avisa).
- FR-35 Página de rolagem infinita ou enorme não trava: há teto de altura e de partes, com aviso de corte.
- FR-36 Se a página só rola dentro de uma caixa, avisar que só o visível dela entrou.
- FR-37 Se a captura da página inteira falhar, salvar a área visível e avisar (comportamento atual mantido).
- NFR-7 Nenhuma permissão nova; funciona com `activeTab` (sem a permissão opcional de todos os sites).
- NFR-8 Textos novos em `en` e `pt_BR`; docs (privacidade, loja, revisor, arquitetura, README) atualizados.

## Fora de escopo

Expandir o conteúdo de caixas roláveis; quadros de outra origem; PDF; escolher formato; versão nova, release e AMO.
