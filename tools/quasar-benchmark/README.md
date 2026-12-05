# Quasar Alpha: comparación A/B local

Este benchmark compara los dos builds del portafolio en el mismo navegador. No
cambia shaders, animaciones, calidad visual, experiencia accesible ni código
servido en producción. No instala ni descarga un navegador por defecto. El
reporte queda en tu equipo.

- **A:** `f03cf83`, commit padre, antes de optimizar.
- **B:** `0d5c5c7`, optimización auditada. Puedes comparar otro commit, pero
  registra el SHA exacto y no mezcles sus resultados con esta comparación.
- Usa Node 24, el pnpm 10 indicado en el `package.json` del portafolio y Chrome
  estable instalado. En un portátil con GPU híbrida, comprueba en
  `chrome://gpu` que Chrome usa aceleración y la GPU esperada. El reporte
  registra el renderer y dispositivos que Chrome declara; no presupone que
  sea la RTX. Conecta el cargador, fija el modo de energía y cierra otros
  procesos y pestañas pesadas.
- Muestra el navegador, mantenlo al frente y no lo manipules mientras corre.

## 1. Levanta A y B en dos terminales

En el clon del portafolio que contiene este benchmark:

```powershell
git fetch origin
git worktree add --detach ../quasar-before f03cf83
git worktree add --detach ../quasar-after 0d5c5c7
```

Terminal A, desde la raíz de ese clon:

```powershell
cd ../quasar-before
pnpm install --frozen-lockfile
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
```

Terminal B, desde la raíz de ese clon:

```powershell
cd ../quasar-after
pnpm install --frozen-lockfile
pnpm build
pnpm preview --host 127.0.0.1 --port 4174
```

Comprueba que abren `http://127.0.0.1:4173/en/` y `http://127.0.0.1:4174/en/`.
No uses `pnpm dev`: el servidor de desarrollo penaliza o altera la comparación.

## 2. Ejecuta la prueba

En una tercera terminal, desde el clon que contiene este benchmark:

```powershell
cd tools/quasar-benchmark
npm ci
npm run benchmark -- --a-ref f03cf83 --b-ref 0d5c5c7 --repeats 1 --mode immediate --seconds 3
```

Cuando el primer par funcione, ejecuta cinco pares por modo. Usa aquí el
tamaño lógico y DPR que quieras mantener constantes:

```powershell
npm run benchmark -- --a-ref f03cf83 --b-ref 0d5c5c7 --repeats 5 --mode both --seconds 8 --width 1440 --height 900 --dpr 1
```

- `immediate`: clic de navegador sin espera deliberada de precarga. El
  movimiento inmediatamente anterior al clic puede disparar `pointerover`; no
  es una navegación con cachés de todo el sistema vaciadas.
- `prefetch`: hover sobre el disparador durante 1,5 s antes del clic. Ajusta
  `--prefetch-ms` si necesitas un control distinto. El hover no garantiza que
  se haya descargado todo.
- Cada ensayo abre un contexto nuevo. Dentro de cada modo se alterna A/B y
  B/A para reducir el sesgo de calentamiento. El mismo navegador se reutiliza:
  el sistema operativo, la temperatura y los shaders que Chrome comparta no
  se «enfrían» automáticamente.
- Si la apertura falla por timeout, revisa `report.json` y los mensajes del
  navegador. Prueba una sola repetición primero. Usa `--executable` con la ruta
  a Chrome si no se encuentra su instalación habitual. Consulta `--help` para
  modificar las URLs, pero ambas deben ser locales y tener la misma ruta.

Para una sesión de ciclos de apertura y cierre, separada de la comparación
principal, añade `--cycles 10 --repeats 1 --mode immediate --seconds 2`. El
primer ciclo abre en un contexto nuevo; los posteriores deliberadamente
mantienen la misma página y caché. Usa `--screenshots` en una corrida separada
de fidelidad (las capturas ocurren fuera de la ventana medida) y compara el
monolito, lente, partículas y transiciones a ojo. El ruido y la animación
impiden tratar cada píxel como una referencia idéntica.

## 3. Interpreta el reporte

En `results/<timestamp>/` quedan `report.json` (muestras crudas, ejecución,
entorno y diagnósticos), `samples.csv` (una fila por variante y ciclo) y los
PNG si pediste capturas.

| Dato                                                        | Qué mide                                                                          | Qué no demuestra                                                                                 |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Clic → apertura / revelado                                  | Tiempo desde el evento hasta el anuncio de apertura o el estado activo del portal | Instante exacto en que llega un fotograma al monitor                                             |
| P50/P95/P99 de intervalos, cadencia rAF y porcentaje >50 ms | Ritmo de callbacks, para el inicio y para la escena estable por separado          | FPS presentados ni tiempo GPU                                                                    |
| Dimensiones del canvas (muestreo cada 100 ms)               | Proxy de la resolución interna de la escena                                       | Igualdad de antialiasing, buffers intermedios ni calidad visual completa                         |
| Heap y contadores DOM de Chrome                             | Tendencia antes, activo y tras los cierres                                        | VRAM ni prueba definitiva de fuga; no se fuerza GC                                               |
| Long tasks, fallback, errores y pérdidas de contexto        | Señales para investigar una regresión                                             | Que toda pérdida sea inesperada: liberar warp/cerrar puede destruir un contexto intencionalmente |

**Compara con la misma resolución interna.** El JSON no calcula un delta de
P95 entre escenas con buffers distintos, resolución cambiante, pestaña
oculta, fallback, pérdida de contexto, error o muy pocas muestras. Los
ensayos sin aceleración detectada y los headless de integración no deben
usarse como mediciones de hardware. Un delta no significa que toda la
configuración visual coincide: revisa también las capturas y escucha la
reverberación. Si la resolución adaptativa cambia, repórtala como resultado
separado; no desactives calidad ni modifiques el sitio solo para ganar FPS.

Para una afirmación sobre fotogramas presentados o perdidos, graba otra
sesión con el panel [Performance de Chrome DevTools](https://developer.chrome.com/docs/devtools/performance/reference)
y usa su pista **Frames**. Para investigar memoria, cruza tendencias de
heap/DOM con snapshots tras los cierres. Si usas `nvidia-smi`, registra la GPU
completa y su temperatura, pero no atribuyas su VRAM global a JavaScript ni
a una sola pestaña. [Playwright CDP](https://playwright.dev/docs/api/class-cdpsession)
es la fuente de las lecturas auxiliares de Chrome.

Para cambios posteriores, compara medianas de pares válidos y guarda los
JSON originales. Si una variante abre más lento pero la escena es más fluida,
informa ambas cosas en vez de un único veredicto. Los thresholds de
rendimiento no bloquean CI: ese entorno no representa tu portátil.

## Validación del propio kit

Desde el portafolio, `node --test tests/quasar-benchmark.test.mjs` verifica
las métricas, el orden de los ensayos, los argumentos y los casos en que no
debe reportarse un delta. El flujo de navegador también se puede verificar
con `--headless --smoke-swiftshader --executable <ruta>`, si tu Chromium admite
WebGL por software. Es una prueba funcional, no un rendimiento de referencia.
Nada de eso sustituye medir las dos revisiones en tu propio hardware.
