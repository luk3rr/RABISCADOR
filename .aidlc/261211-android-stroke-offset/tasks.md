# Tarefas — android-stroke-offset

Comando de verificação: `make check && make package && make test-firefox` (o da intent anterior).

- [x] T-1 Reproduzir e medir no emulador (barra visível e recolhida), com a extensão real
- [x] T-2 `src/core/viewport.ts` (`canvasSizeFor`, `sameMetrics`) e `Renderer.resize/sync`
- [x] T-3 `app.ts`: escutar `scroll` e `visualViewport.resize` além de `resize`
- [x] T-4 Testes: unitário da geometria, unitário do renderer (falha com o bug), e2e no Firefox
- [x] T-5 Verificação completa e prova no emulador após a correção
- [ ] T-6 Conferir no SM-X620 do dono (depende de permissão do dono)
