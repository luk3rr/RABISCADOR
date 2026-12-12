<p align="center">
  <img src="docs/img/icon.png" alt="Ícone do Rabiscador" width="128" height="128">
</p>

<h1 align="center">Rabiscador</h1>

<p align="center">
  Desenhe e escreva sobre qualquer página com caneta, dedo ou mouse.<br>
  Extensão para Firefox no computador e no Android, pensada para tablets com S Pen, sem conta e sem rede.
</p>

<p align="center">
  <img src="store/drawing.png" alt="Rabiscador desenhando sobre uma página" width="800">
</p>

---

O **Rabiscador** põe uma camada de desenho sobre a página que você está lendo. Os traços ficam presos ao conteúdo:
rolam junto com o texto, com caixas roláveis e com quadros da mesma origem, em vez de ficarem pintados na tela.

### O que dá para fazer

- **Desenhar** com caneta, brilho (marca-texto), retângulo, círculo e triângulo.
- **Apagar** com a borracha e **selecionar** formas para mover e redimensionar com oito alças. Uma bolinha azul no
  centro da forma selecionada serve para arrastá-la.
- **Selecionar por área:** com a ferramenta Selecionar, arraste sobre um espaço vazio e tudo que couber inteiro na
  caixa é selecionado, para mover ou apagar de uma vez.
- **Personalizar** cor, espessura e brilho na barra; a tinta pode ser temporária (some sozinha) ou permanente.
- **Usar a S Pen:** no modo "só caneta" o dedo rola a página e a caneta desenha. O modo "Automático" passa a só
  caneta ao detectar uma caneta.
- **Capturar** a área visível com os desenhos por cima, em PNG.
- **Recarregar sem perder o lugar:** a barra volta sozinha em qualquer página do mesmo site, e com "Salvar esta
  página" ligado o desenho volta junto.

### Seus desenhos ficam apenas no seu aparelho

- A extensão não tem código de rede: nada sai do aparelho e não há conta nem servidor.
- Os desenhos só são guardados se você ligar "Salvar esta página", e cada página pode ser esquecida em separado.
- Detalhes em [`docs/privacy.md`](docs/privacy.md).

## Instalação

Requer o Firefox 140 ou mais novo no computador, ou o Firefox 142 ou mais novo no Android. A extensão ainda não está
publicada no addons.mozilla.org.

### Computador

1. Gere a extensão com `make build` (veja [Desenvolvimento](#desenvolvimento)).
2. No Firefox, abra `about:debugging`, vá em **Este Firefox** e clique em **Carregar extensão temporária**.
3. Escolha o arquivo `dist/manifest.json`.

### Android

1. Ative a **Depuração remota via USB** no Firefox do aparelho e conecte-o ao computador.
2. Depois de `make build`, rode `pnpm exec web-ext run --source-dir dist --target firefox-android --android-device <serial>` (o serial aparece em `adb devices`).

Uma extensão temporária some quando o Firefox reinicia; a instalação permanente depende da publicação.

## Como usar

Clique no botão da barra do Firefox (no Android: Menu > Extensões > "Ligar ou desligar o Rabiscador nesta página")
ou use `Alt+Shift+R`. Na primeira vez, o Firefox pergunta uma vez se a extensão pode rodar em todos os sites; isso
serve só para a barra voltar sozinha depois de recarregar. Se você negar, tudo funciona, mas a barra fica desligada a
cada recarga.

Tocar em qualquer botão da barra mostra um aviso curto com o que ele faz.

> [!NOTE]
> O Firefox para Android não informa o botão lateral da S Pen. Para apagar, toque na borracha da barra; toque de novo
> para voltar à ferramenta anterior.

## Permissões

`activeTab`, `scripting` e `storage`. A extensão só mexe na aba em que você a liga. A permissão opcional de todos os
sites serve para restaurar desenhos salvos e manter a barra ligada depois de recarregar, e pode ser revogada a
qualquer momento no navegador.

## Desenvolvimento

```sh
make install        # dependências (pnpm)
make help           # todos os comandos
make check          # cabeçalhos, formato, lint, tipos, testes unitários com cobertura, web-ext lint
make test-firefox   # testes WebDriver num Firefox real, com perfil descartável
make package        # .xpi e zip do código para a AMO em web-ext-artifacts/, com conferência do pacote
make run            # abre o Firefox com a extensão num perfil descartável
make test-android   # roteiro de caneta e dedo num aparelho via adb (semiautomático)
make licenses       # licenças das dependências de desenvolvimento
```

É escrito em TypeScript, com esbuild, Vitest, ESLint, Prettier e pnpm. Código, comentários e commits em inglês; textos
da interface em `src/_locales` (`en` e `pt_BR`).

Arquitetura: [`docs/architecture.md`](docs/architecture.md). Roteiro no tablet real:
[`docs/owner-checklist.md`](docs/owner-checklist.md). Medições no Android:
[`docs/android-validation.md`](docs/android-validation.md). Publicação: [`docs/publishing.md`](docs/publishing.md).

## Licença

AGPL-3.0-or-later. Veja [LICENSE](LICENSE).
