# Evidência — first-release

Data: 2026-12-12. Firefox 159 desktop (snap), Node 22.22.1, pnpm 12.18.0.

## Automático

`make check && make package && make test-firefox` passou: cabeçalhos, Prettier, ESLint, tsc,
Vitest com cobertura (núcleo 99% de linhas), `web-ext lint` (0 erros, 0 avisos, 0 notas), pacote
conferido, e2e 40 passaram e 1 ficou ignorado (já era assim antes desta intent).

## Versão e manifest (R1)

`package.json` 0.1.0 → `dist/manifest.json` 0.1.0 → `.xpi` (o manifest do `.xpi` é idêntico ao de
`dist/`). Id `rabiscador@luk3rr.com`; `strict_min_version` 140 (Firefox) e 142 (Android);
`data_collection_permissions.required: ["none"]`; permissões `activeTab`, `scripting`, `storage` e
`optional_host_permissions: ["<all_urls>"]`.

## Zip do código-fonte reconstrói o pacote (R6)

O zip foi descompactado numa pasta limpa, `pnpm install --frozen-lockfile` e `make package` rodaram
(sem checkout git o passo do zip é pulado). `manifest.json`, `background.js`, `content.js`,
`options.js`, `restore.js` e `options.html` saíram byte a byte iguais aos do `.xpi` original. O hash
do `.xpi` difere (datas do arquivo zip; BL-15).

## Capturas (R4)

`make store-shots`: cinco PNGs 1280x800 em `store/` a partir de `dist-test` (o mesmo código do
pacote mais o gancho de teste, que não aparece na tela), numa página local neutra. `store/drawing.png`
(barra antiga) removido. Vistas uma a uma: sem dados pessoais.

## Não provado

S Pen real, Samsung Internet, Firefox 140/142 (só 159 desktop e 162 Android rodados), instalação do
`.xpi` assinado não listado no Android, aprovação da AMO.
