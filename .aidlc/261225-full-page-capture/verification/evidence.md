# Evidência — full-page-capture (2026-12-25)

- `make check && make package && make test-firefox`: ver o resultado abaixo.
- Firefox 159 desktop (WebDriver, build de teste): página curta sem desenho, 6000 px com cabeçalho fixo e blocos
  preguiçosos a partir do meio, 24000 px em 2 partes com traços nas duas, rolagem restaurada.
- Firefox 159 desktop, pacote publicável só com `activeTab` (botão da barra acionado pelo chrome, script temporário
  não versionado): 24000 px em 2 PNGs de 1354 px de largura.
- Emulador Android 162.0.2, pacote publicável: ver `docs/android-validation.md`.
- Não provado: tablet real e S Pen; sites reais (só páginas de teste); aviso de "caixa rolável" só em teste unitário.
