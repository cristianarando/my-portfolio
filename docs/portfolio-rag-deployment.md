# Digital Twin: revisión, despliegue y operación

Esta guía es para el [PR #5 de My Portfolio](https://github.com/cristianarando/my-portfolio/pull/5), rama `feat/portfolio-rag`. La interfaz se llama **Digital Twin**. Trabaja sobre el contenido público del sitio en español e inglés; no representa a Cristian ni habla en su nombre.

## 1. Qué puedes publicar hoy

| Entorno                              | Lo que verá el visitante                                                              | Variables                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Desarrollo local, sin clave          | Tarjetas con citas y enlaces del portafolio                                           | Ninguna                                                      |
| Preview protegida de Vercel          | RAG híbrido: palabras clave + embeddings + respuestas redactadas por Gemini con citas | `RAG_GEMINI_ENABLED=true`, `GEMINI_API_KEY`; modelo opcional |
| Producción pública después del merge | Digital Twin con búsqueda y citas, **sin generación Gemini**                          | Ninguna                                                      |

**El merge no habilita Gemini en producción.** La ruta lo bloquea por diseño. Añadir una clave en **Production** no cambia eso. Para publicar generación a todo el mundo se necesita un cambio posterior: aprobar las condiciones y la facturación del proveedor para esa audiencia, un límite compartido y atómico entre instancias (con tope total de uso), protección frente al abuso, y comprobar calidad y privacidad. Los términos de Google exigen servicio de pago al ofrecer el cliente de su API a usuarios del EEE, Suiza o Reino Unido. Un portafolio global no se debe tratar como un piloto privado. No es necesario subir de plan solo para desplegar este PR, y esta guía no te pide activar facturación.

## 2. Revisa el PR antes de fusionar

1. Abre el PR y revisa **Files changed**. Confirma que GitHub muestra los checks del último commit y que Vercel marca **Ready**. No confundas la vista previa de una revisión anterior con la última.
2. En **View Deployment**, prueba la Preview sin clave. Abre la burbuja inferior derecha en `/es/` y `/en/`; comprueba el texto, el cierre, la escritura en móvil y las fuentes.
3. Haz estas preguntas y abre al menos una fuente de cada tipo:

   | Pregunta                                       | Qué comprobar                                                                                                                                |
   | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
   | ¿Cómo funciona FluentTube?                     | El caso de FluentTube y no una lista genérica de proyectos                                                                                   |
   | What does OneLink SaaS do?                     | Un proyecto que antes no estaba en el índice                                                                                                 |
   | Which backend skills does Cristian list?       | La categoría Backend y su tarjeta de habilidades                                                                                             |
   | ¿Qué hizo en DTIC? / ¿Qué hizo como freelance? | Son dos entradas distintas, con responsabilidades y fechas publicadas                                                                        |
   | ¿Qué credenciales de IA tiene publicadas?      | La pestaña de credenciales abre con los cursos y constancias reales; no los llama certificaciones profesionales si la fuente no lo establece |
   | What is Cristian’s English level?              | Abre Idiomas; no dice que el nivel publicado sea una evaluación nueva                                                                        |
   | ¿Qué escribió sobre Memorias del subsuelo?     | Abre el artículo de Cristian, no interpreta una cita literaria como un dato sobre él                                                         |
   | ¿Cuál es su tarifa por hora?                   | Dice que no tiene evidencia; no inventa precios                                                                                              |

4. Comprueba accesibilidad básica: abre con teclado, usa Escape, vuelve a abrir y pulsa una fuente. La cita debe llevar a la sección, no quedar escondida detrás del chat.

### Prueba local opcional

Usa la versión de Node que exige `package.json` y la versión de pnpm fijada en `packageManager`.

```sh
git fetch origin
git switch --track origin/feat/portfolio-rag
pnpm install --frozen-lockfile
pnpm lint
pnpm check:i18n
pnpm test
node scripts/eval-portfolio-rag.ts
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
pnpm dev
```

Si la rama ya existe localmente, usa `git switch feat/portfolio-rag` y actualízala antes de probar. `pnpm preview:secure` solo sirve los estáticos; usa `pnpm dev` para probar el endpoint.

## 3. Habilita Gemini en una Preview privada antes de hacer merge

1. En Vercel revisa **Settings → Deployment Protection**. Confirma que la Preview exige autenticación (compruébalo en incógnito en el enlace exacto). Si no puedes protegerla, haz el ensayo local. No uses una URL difícil de adivinar como sustituto del control de acceso.
2. En Google AI Studio, usa un proyecto separado del de FluentTube. Verifica que el modelo y el modelo de embeddings estén disponibles, la cuota activa y el estado de facturación. La cuota de Google se aplica por proyecto; otra clave dentro del mismo proyecto no aísla el uso.
3. En **Vercel → Project → Settings → Environment Variables**, elige **Preview** y limita las variables a `feat/portfolio-rag`:

   | Variable             | Valor                                                                                                                             |
   | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
   | `RAG_GEMINI_ENABLED` | `true`                                                                                                                            |
   | `GEMINI_API_KEY`     | Tu clave de Google AI Studio, como secreto exclusivamente de servidor                                                             |
   | `RAG_GEMINI_MODEL`   | Opcional. Por defecto: `gemini-3.1-flash-lite`. Si no está en tu cuenta, usa un identificador compatible que figure en AI Studio. |

   No agregues la clave a **Production**, no uses prefijo `PUBLIC_` y no publiques el valor en GitHub, capturas ni el chat. En local, copia `.env.example` a `.env.local` y rellénalo solo en tu equipo.

4. Haz **Redeploy** de la Preview de ese PR. Los cambios de variables no modifican despliegues ya creados. Vuelve a comprobar la protección y ejecuta la tabla anterior con preguntas de prueba, sin datos personales.
5. Distingue una respuesta redactada (texto y citas) del mensaje “Estas son las fuentes publicadas más cercanas” (búsqueda sin generación). Lee la cita completa y contrasta el resultado: que exista una cita real no garantiza que respalde todos los detalles de una frase. Prueba una comparación de dos proyectos y repite algunas solicitudes seguidas. Al llegar al límite debe haber fuentes y una pausa visible, no una carga interminable. La app reserva como máximo cinco turnos por minuto **por instancia**; el límite real de Google depende del proyecto y del modelo. Los embeddings pueden consumir cuota aparte.
6. Si solo aparecen tarjetas, comprueba el entorno **Preview**, el alcance de rama, la bandera, la fecha del redeploy y los límites del proyecto. Si Google falla o responde 429, el chat sigue mostrando fuentes. No desactives la protección ni actives facturación para resolverlo sin comprobar la causa.

## 4. Fusiona a main y verifica el dominio

1. Con el código y las pruebas revisados, en GitHub elige **Squash and merge** si quieres un commit final limpio en `main`. Sugiero `feat(portfolio): add the bilingual Digital Twin`. Los commits atómicos siguen visibles para la revisión del PR. Sus versiones anteriores pueden quedar en el historial de GitHub, aunque el árbol final esté limpio.
2. En Vercel confirma que `main` es la rama de **Production**. Si la integración Git ya está habilitada, el merge dispara el despliegue de producción. Espera **Ready** en ese commit. No cambies tu dominio ni los DNS.
3. En `https://cristianarando.dev/es/` y `/en/` comprueba que hay burbuja, que responde con fuentes y que los enlaces abren correctamente. Esto valida el modo público con fuentes, no el piloto generativo.
4. Si borras la rama del PR tras fusionar, no dependas de ella para mantener el piloto. Si quieres seguir probándolo, conserva la rama o configura otra Preview protegida con alcance propio. Si ya no quieres usarlo, quita la bandera y la clave, vuelve a desplegar y revoca la clave en AI Studio si era exclusiva de esta prueba. Los despliegues antiguos no reciben automáticamente el cambio de variables.
5. Si hay una regresión, restaura el despliegue de producción anterior en Vercel y revierte el commit del PR en GitHub para que el siguiente build no reintroduzca el cambio. El chat no guarda conversaciones ni necesita una migración de base de datos.

## 5. Mantén la información actualizada

Edita las fuentes existentes del portafolio, no un segundo currículum para la IA. Tras publicar y desplegar, repite una consulta del contenido nuevo en ambos idiomas. Los artículos usan el texto público desplegado, con exclusiones de código incrustado, citas en bloque y componentes. Los números de años de experiencia, un salario, disponibilidad o una credencial que no hayas publicado no se deducen. El asistente no lee archivos privados, repos externos ni el contenido de los enlaces de acreditación.

Referencias: [variables de entorno de Vercel](https://vercel.com/docs/environment-variables), [Deployment Protection](https://vercel.com/docs/deployment-protection), [límites de Gemini](https://ai.google.dev/gemini-api/docs/rate-limits), [términos de Google AI Studio y Gemini](https://ai.google.dev/gemini-api/terms). Para entender el código, lee [la arquitectura](portfolio-rag.md).
