# Evidência — android-stroke-offset

Emulador: AVD `tablet` (2560x1600, dpr 2), Firefox 162, extensão como complemento temporário,
stylus de `adb shell input stylus swipe` em y=1000 px de tela; posição do traço lida do screenshot.

| Build                    | Barra visível | Barra recolhida |
| ------------------------ | ------------- | --------------- |
| antes da correção        | 1136,5 (+136) | 999,5           |
| depois da correção       | 999,5         | 999,5           |

Automático: `make check && make package && make test-firefox` passou (218 unitários, 35 e2e).
O unitário `sizes the canvases from innerWidth/innerHeight, never from 100vw/100vh` falha com o
código antigo (`expected '100vw' to be '1280px'`). O e2e de geometria no Firefox desktop não
reproduz a diferença `100vh` × `innerHeight` (não há barra dinâmica), então só o unitário e o
emulador protegem essa regressão.

Tablet do dono (SM-X620, Firefox 162, dpr 1,75), complemento temporário via `web-ext`, stylus
injetado por `adb` em y=1000 px: antes 1105,5 (barra visível) e 999,5 (recolhida); depois 999,5 e
999,5. Gravações de tela (antes/depois) ficaram só na máquina de desenvolvimento.

Não provado: traço com o S Pen real e conferência visual da bolinha de hover (o stylus foi injetado
por `adb`).
