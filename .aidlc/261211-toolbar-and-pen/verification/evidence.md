# Evidência — toolbar-and-pen (2026-12-11)

- `make check`: tipos, ESLint, Prettier, cabeçalhos, 272 testes unitários (cobertura 99% em src/core e src/shared), web-ext lint sem avisos.
- `make package`: .xpi e zip de código-fonte gerados; conferência do pacote OK.
- `make test-firefox`: 40 passaram, 1 ignorado (Firefox real, perfil descartável). Inclui `reload.e2e.ts` (barra volta após recarregar com desenho salvo; não volta em outro site; fica desligada após ✕), mover pelo ponto central e seleção por área.
- Tablet SM-X620 (Firefox 162, Chrome 158): medição do botão da S Pen e conferência de ícones, avisos, ponto central, minimizar, seleção por área (ver docs/android-validation.md).
- Não provado: botão lateral lendo no Firefox (não é informado); Samsung Internet; pedido de permissão no Android após a última versão; desempenho ao rabiscar muito medido só no desktop (20 mil pontos ≈25 ms por quadro antes da correção).
