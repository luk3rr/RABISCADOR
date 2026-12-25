# Plano — full-page-capture

Verificação: `make check && make package && make test-firefox`

- [x] T-1 `src/shared/screenshot.ts`: plano de partes, teto, nomes `-partNofM` (testes unitários)
- [x] T-2 `captureVisibleTab` com `rect` no background; remover `captureTab` (testes)
- [x] T-3 `Screenshotter`: rolar para carregar, topo, partes, desenhos deslocados, restaurar, aviso de caixa (testes)
- [x] T-4 Barra: menu da câmera; i18n `en`/`pt_BR` (testes)
- [x] T-5 E2E no Firefox real: página curta e muito longa, com e sem desenhos, fixos, preguiçosos, partes
- [x] T-6 Emulador Android com o pacote publicável (só `activeTab`): página inteira e várias partes
- [x] T-7 Docs (arquitetura, privacidade, loja, revisor, README, validação Android) e backlog
