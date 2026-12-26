import { fluenttubeByLang } from "../i18n/fluenttube.ts";
import type { ProjectId } from "./projects";
import type { Lang } from "../i18n/utils";

export type { ProjectId };

export interface CaseStudyData {
  problem: string;
  architecture: string[];
  tradeoff: string;
  lesson: string;
  requestFlow?: string;
  validateNext?: string;
}

export const caseStudiesByLang: Record<
  Lang,
  Record<ProjectId, CaseStudyData>
> = {
  en: {
    "my-portfolio": {
      problem:
        "A personal engineering portfolio often becomes a static brochure that hides architectural decisions, mixes localized content incoherently, or opens XSS surfaces through unsafe inline scripts. cristianarando.dev addresses this as a deterministic 5-locale publishing engine combined with an evidence-grounded Digital Twin.",
      architecture: [
        "Astro generates static pages in five languages, MDX articles, RSS feeds, /llms.txt and search indexes. Sharp renders 1200 × 630 Open Graph images from SVG templates.",
        "The Content Security Policy blocks inline JavaScript. Vercel uses Accept-Language to redirect visitors from the root URL.",
        "Hybrid RAG Digital Twin backend uniting BM25 lexical scoring with Int8 quantized BGE-M3 dense vectors and Cloudflare Workers AI claim-quote verification.",
        "Build-time and CI safeguards (check-i18n, tsc --noEmit, rag:eval offline recall harness, and JSDOM post-build HTML/XML/CSP auditor) enforcing structural invariants on every change.",
      ],
      tradeoff:
        "Building five languages and checking each page with JSDOM takes extra time in CI. The checks catch broken links, missing metadata and inline scripts before publication.",
      lesson:
        "Treat a portfolio with the same architectural rigor as production systems: keep content, i18n, telemetry, and grounded retrieval verifiable through reproducible tests rather than hand-waved assertions.",
      validateNext:
        "Search for “Kerr” in English and then in all languages. Check that each result opens in the language shown.",
    },
    microstore: {
      problem:
        "When a customer orders the last item online, the cashier at that branch needs to know whether it is still available to sell.",
      architecture: [
        "The React storefront calculates a delivery or pickup quote with the Hono API before handing the order over to WhatsApp.",
        "The catalog, register and inventory modules share a SQLite database. Each branch tracks the units it has on hand and the units reserved for orders.",
        "Server-sent events notify staff of incoming orders. Idempotency keys let the register retry a sale after an interrupted connection without charging twice.",
      ],
      tradeoff:
        "A single Node.js process and SQLite keep the shop easy to host. SQLite handles one writer at a time, so sales and stock transfers need short transactions.",
      lesson:
        "Recording reservations separately from completed sales lets staff see what is on the shelf and what they can still promise to a customer.",
      requestFlow:
        "The store calculates a quote before opening WhatsApp. The branch tracks reserved units separately from those still available for sale.",
      validateNext:
        "Interrupt a sale after payment and retry with the same idempotency key. Verify one charge and one stock deduction.",
    },
    "onelink-saas": {
      problem:
        "I wanted creators to share one page, see visits by country and manage subscriptions while keeping click tracking off the navigation path.",
      architecture: [
        "Turborepo monorepo orchestrating Next.js 16 (React 19 App Router) with Server Components and ISR for vanity profiles.",
        "NestJS handles plans and subscriptions through Stripe and provides links to PDF invoices.",
        "Dual-database persistence: PostgreSQL 16 with Prisma 6 for relational core schemas, combined with TimescaleDB hypertables for telemetry.",
        "Redis 7 Stack for cache-aside profile delivery, backed by BullMQ for asynchronous click beacon and audit log ingestion.",
        "The dashboard groups clicks by link and visits by country.",
      ],
      tradeoff:
        "Using TimescaleDB Hypertables provides automatic chunk partitioning and rapid aggregate rollups for analytics, but requires dedicated schema management alongside standard Prisma migrations. Cache-aside Redis guarantees fast lookups while requiring strict invalidation on profile updates.",
      lesson:
        "Decouple hot-path profile read operations from analytical write tracking using message queues. In high-traffic public profiles, no analytics logging should ever block page response latency.",
      validateNext:
        "Delay analytics processing in a test and check whether the destination opens while the click is pending.",
    },
    "kerr-spacetime-workstation": {
      problem:
        "High-fidelity, real-time visualization of General Relativistic effects around a rotating black hole (Kerr metric) in the browser, requiring real-time tensor computation, numerical geodesic integration, and physical radiative transfer without server dependencies.",
      architecture: [
        "WebGL 2.0 and Three.js r160 pipeline running custom GLSL shaders for real-time relativistic ray-marching and accretion disk emission.",
        "Exact Boyer-Lindquist metric tensor evaluation g_mu_nu(r, theta) computed in real-time geometric units (G = c = 1).",
        "4th-order Runge-Kutta (RK4) numerical integrator for timelike and null geodesics, handling zoom-whirl orbits, apsidal precession, and ISCO circularization.",
        "Novikov-Thorne relativistic thin-disk radiative transfer model with Liouville's theorem (I_obs = g^4 * I_em) for Doppler beaming and gravitational redshift.",
        "Interactive diagnostic oscilloscopes for effective potential V_eff(r) and symplectic phase-space portraits.",
      ],
      tradeoff:
        "Executing the entire numerical relativity pipeline inside WebGL shaders and browser JavaScript maximizes accessibility and portability (zero backend requirements), but limits the integration precision compared to heavy distributed relativistic GRMHD codes.",
      lesson:
        "Mathematical invariants (like Kretschmann scalar, conserved energy E, and angular momentum L_z) must serve as continuous unit tests and numerical stability checks in real-time physics simulations.",
      validateNext:
        "Repeat the orbit with half the integration step and compare the drift in energy and angular momentum.",
    },
    "crowdsafe-physics": {
      problem:
        "A research studio for pedestrian dynamics and evacuation simulation, providing reproducible simulations of human contact mechanics, escape panic dynamics, and architectural exit bottlenecks.",
      architecture: [
        "Physics engine implementing the Helbing-Farkas-Vicsek (HFV) model with social, elastic, and frictional forces.",
        "FastAPI backend with WebSockets for real-time frame streaming, telemetry inspection, and simulation orchestration.",
        "Interactive scenario editor allowing real-time geometric authoring of walls, pillars, exits, and agent spawn zones.",
        "A/B scenario comparison engine supporting common-seed experimentation, parameter sweeps, and sensitivity analysis.",
        "Rigorous validation module evaluating empirical benchmarks against the HERMES dataset with reproducible CLI tools.",
      ],
      tradeoff:
        "Microscopic social-force agent models capture panic clustering and arching bottlenecks at exits that macroscopic fluid models miss, but computational complexity scales quadratically O(N^2) with crowd density without spatial partitioning.",
      lesson:
        "Separate scenario authoring, physical numerical integration, and telemetry recording into decoupled pipelines so that experiment configurations remain completely deterministic and reproducible.",
      validateNext:
        "Keep the seed and crowd size fixed. Vary only the exit width and compare evacuation time and density near the door.",
    },
    fluenttube: fluenttubeByLang.en.study,
    "reservation-microsystem": {
      problem:
        "Two people can see the same available time. Only one should be able to book it.",
      architecture: [
        "Next.js 16 App Router and React 19 powering a 4-step customer booking wizard (with OAuth draft persistence, load-balanced auto-assignment, ISO/IEC 18004 SVG QR pass, and .ics/Google Calendar export) alongside a role-protected /admin portal.",
        "Inside the Prisma transaction, withImmediateLock acquires SQLite write access with a no-op update to BusinessSettings. I then recheck availability.",
        "Server-side filtered SSE (/api/events) preventing cross-role PII leaks, paired with zero-dependency RFC 8292 VAPID ES256 and RFC 8291 aes128gcm Web Push over node:crypto backed by a persistent PushDelivery outbox with automated 24h/2h reminders.",
        "Hardened HMAC-SHA256 HttpOnly sessions with sessionVersion revocation, Google OAuth CSRF state nonces, SSRF guards, proxy-aware rate limiting, anti-hoarding booking caps, and 2-strike no-show protection.",
        "Low-memory node:24-alpine Docker deployment (650m limit, 127.0.0.1:3000) with rotating preventive SQLite backups and prisma migrate deploy startup recovery.",
      ],
      tradeoff:
        "SQLite allows one writer at a time. Keeping the transaction short reduces waiting for other bookings.",
      lesson:
        "In the concurrency test, two requests for one slot produce one booking and one BookingConflictError with HTTP status 409. A SQLite lock error would fail the test.",
      validateNext:
        "Send two simultaneous requests for the last slot. Check for one stored booking and one HTTP 409 conflict.",
    },
    "inside-link": {
      problem:
        "Third-party link shorteners and link-in-bio services often bundle tracking scripts, cookies, and subscription walls while fragmenting how projects are presented. InsideLink provides a self-hosted shortlink engine and public link directory on a custom domain (links.cristianarando.dev), uniting direct redirects, compact project HUB cards, and privacy-first analytics under single-owner control.",
      architecture: [
        "Next.js 16 and React 19 power the public link directory, slug resolver, and admin workspace over Drizzle ORM and Turso/libSQL, with single-owner access enforced via Better-Auth and GitHub OAuth.",
        "Administrable dynamic categories with manual editorial ordering and cursor-based pagination, paired with configurable public directory layouts (Grouped, Bento, Grid, and List).",
        "Compact monochromatic HUB cards (400px) with custom vector illustrations per project, opt-in technical and gallery sections, and a redesigned admin editor featuring a live 1:1 public preview.",
        "Smart conditional routing (Accept-Language, device, OS, country, scheduling, and expiration rules) alongside PIN-protected vaults hardened with scrypt hashing and rate limiting.",
        "Built-in SVG/PNG QR studio, dynamic Open Graph generation, non-destructive JSON Backup & Restore, and privacy-first analytics with no cookies or IP address storage.",
      ],
      tradeoff:
        "Restricting authentication to a single owner and keeping data and backups inside Turso/libSQL with JSON export/restore eliminates multi-tenant overhead and third-party SaaS dependencies, intentionally focusing on personal infrastructure rather than multi-tenant commercial hosting. Avoiding cookies and IP storage protects visitor privacy at the cost of not tracking unique cross-session visitors.",
      lesson:
        "Treating editorial workflow (manual category ordering, opt-in HUB sections, and live 1:1 preview) with the same rigor as conditional routing, cryptographic PIN protection, and non-destructive backups keeps a personal link directory maintainable and decoupled from the main portfolio.",
      requestFlow:
        "When someone opens /resume, the server matches the browser’s language preferences against the link rules. If none match, it serves the default PDF.",
      validateNext:
        "With the sample data, request /resume with es-BO, de-DE and fr-FR. Check that the 307 redirects point to the Spanish, German and English CVs respectively.",
    },
    "explora-bolivia": {
      problem:
        "A Bolivia-focused exploration application needs a clear way to present destinations and organize the data behind that experience.",
      architecture: [
        "Next.js and Shadcn are the catalogued presentation stack.",
        "NestJS defines a separate backend boundary, with TypeORM and PostgreSQL for structured persistence.",
        "Docker and GitLab are listed among the project tools. Reproducible environments and automated validation are useful considerations for this combination.",
      ],
      tradeoff:
        "A structured frontend/backend split provides room for independent evolution, with the cost of more contracts and services to maintain. Relational modelling makes consistency explicit but requires deliberate schema migrations.",
      lesson:
        "Explain the data model and API contract together: how a destination is represented, how it is fetched, and which layer owns validation.",
      requestFlow:
        "Next.js renders the places catalog. The NestJS API uses TypeORM to read related tourism records from PostgreSQL.",
      validateNext:
        "Try a place without a photo and one without a description. Check that both are identifiable and accessible from the catalog.",
    },
    "maxi-basquet": {
      problem:
        "An international basketball tournament involves related information such as teams and competition records. A clear administrative workflow matters as much as the public presentation.",
      architecture: [
        "The catalog lists Django and Python for the application.",
        "PostgreSQL supplies relational persistence; Bootstrap supplies the interface styling.",
        "A useful design review follows a record from form validation through application rules to database constraints.",
      ],
      tradeoff:
        "An integrated framework can keep the deployment and development workflow compact. Rich live interactions may require additional client behavior as requirements grow.",
      lesson:
        "Put competition rules in a clear application layer and use database constraints for invariants. A successful form submission should represent a valid domain operation.",
      requestFlow:
        "Django validates the match data before writing it to PostgreSQL. The standings put the result in the context of the tournament.",
      validateNext:
        "Correct a score and check the standings. The new score should replace the previous one without counting the match twice.",
    },
    "long-old-live": {
      problem:
        "A wellbeing website for older adults presents muscle exercises and mental activities. Clear instructions and approachable navigation are central design concerns.",
      architecture: [
        "The catalog lists vanilla JavaScript, HTML, CSS and Bootstrap.",
        "Firebase is the listed backend platform.",
        "A useful boundary separates rendering, user interactions, and calls to backend services rather than mixing them in each event handler.",
      ],
      tradeoff:
        "Direct use of browser primitives keeps the interface approachable and avoids a framework runtime. As complexity increases, consistent state handling and reusable modules require deliberate discipline.",
      lesson:
        "Start with semantic HTML, then add behavior through small modules. For any client-accessible backend, review access rules independently of interface controls.",
      requestFlow:
        "Selecting an activity updates the page through JavaScript. Firebase access stays separate from the page controls.",
      validateNext:
        "Zoom to 200% and open a routine with the keyboard. Check that focus stays visible and instructions remain readable.",
    },
  },
  es: {
    "my-portfolio": {
      problem:
        "Un portafolio de ingeniería suele reducirse a un folleto estático que oculta decisiones arquitectónicas, desalinea traducciones o introduce riesgos XSS mediante scripts en línea. cristianarando.dev resuelve esto como un motor editorial determinista en 5 idiomas con un Gemelo Digital respaldado por evidencias.",
      architecture: [
        "Astro genera páginas estáticas en cinco idiomas, artículos MDX, canales RSS, /llms.txt e índices de búsqueda. Sharp convierte plantillas SVG en imágenes Open Graph de 1200 × 630.",
        "La política de seguridad de contenido bloquea el JavaScript en línea. Vercel usa Accept-Language para redirigir las visitas a la raíz del sitio.",
        "Motor Hybrid RAG del Gemelo Digital que combina puntuación léxica BM25 con vectores cuantizados BGE-M3 (Int8) y verificación de citas textuales en Cloudflare Workers AI.",
        "Salvaguardas automatizadas en CI (check-i18n, tsc --noEmit, evaluación rag:eval sin conexión y auditor JSDOM post-build) verificando enlaces, metadatos e invariantes CSP.",
      ],
      tradeoff:
        "Generar las cinco versiones y revisar cada página con JSDOM alarga la integración continua. Estas comprobaciones detectan enlaces rotos, metadatos faltantes y scripts en línea antes de publicar.",
      lesson:
        "Aplicar la misma disciplina arquitectónica al portafolio que a un sistema de producción —tratando i18n, SEO y recuperación RAG como contratos verificables— convierte la documentación técnica en evidencia viva.",
      validateNext:
        "Busca «Kerr» en español y luego en todos los idiomas. Abre un resultado y comprueba que el idioma de la ficha coincide con el indicado.",
    },
    microstore: {
      problem:
        "Cuando alguien pide en línea la última unidad de un producto, el cajero de esa sucursal necesita saber si todavía puede venderla en el mostrador.",
      architecture: [
        "El catálogo en React consulta a la API de Hono para calcular el importe con entrega o recojo antes de pasar el pedido a WhatsApp.",
        "El catálogo, la caja y el inventario comparten una base SQLite. Cada sucursal distingue las existencias físicas de las unidades reservadas.",
        "Los eventos enviados por el servidor (SSE) avisan al personal cuando llega un pedido. Si se corta la conexión, la caja puede reintentar la venta con la misma clave de idempotencia sin duplicar el cobro.",
      ],
      tradeoff:
        "Un proceso de Node.js y una base SQLite simplifican la instalación en el comercio. SQLite admite una escritura a la vez, por lo que conviene que las transacciones de venta y traspaso sean breves.",
      lesson:
        "Registrar las reservas por separado permite distinguir cuántas unidades quedan en el estante y cuántas se pueden ofrecer al siguiente cliente.",
      requestFlow:
        "La tienda calcula el importe antes de abrir WhatsApp. Al reservar existencias, la sucursal distingue las unidades comprometidas de las que aún puede vender.",
      validateNext:
        "Interrumpe una venta después del cobro y reintenta con la misma clave de idempotencia. Comprueba que solo haya un cobro y un descuento de inventario.",
    },
    "onelink-saas": {
      problem:
        "Quería que los creadores pudieran compartir una sola página, consultar las visitas por país y gestionar sus suscripciones sin que el registro de clics retrasara la navegación.",
      architecture: [
        "Monorepositorio Turborepo con Next.js 16 (React 19 App Router), Server Components y regeneración estática incremental (ISR).",
        "NestJS gestiona los planes y las suscripciones con Stripe y ofrece enlaces a las facturas en PDF.",
        "Persistencia dual: PostgreSQL 16 con Prisma 6 para modelos relacionales junto a hypertables de TimescaleDB para series temporales.",
        "Redis 7 Stack bajo patrón cache-aside para lectura veloz de perfiles, respaldado por colas asíncronas BullMQ para analítica y auditoría.",
        "El panel agrupa los clics por enlace y las visitas por país.",
      ],
      tradeoff:
        "TimescaleDB Hypertables brinda particionado automático de chunks y agregaciones ultra rápidas, pero exige migraciones dedicadas junto a Prisma. Redis como cache-aside acelera lecturas pero requiere invalidación rigurosa al actualizar perfiles.",
      lesson:
        "Desacopla las lecturas críticas de perfiles del registro analítico de escritura mediante colas de mensajes. En servicios públicos de alto tráfico, la analítica nunca debe penalizar la latencia de respuesta.",
      validateNext:
        "Retrasa el procesamiento de estadísticas en una prueba y comprueba si el visitante llega al destino mientras el clic sigue pendiente.",
    },
    "kerr-spacetime-workstation": {
      problem:
        "Visualización interactiva y físicamente rigurosa de efectos de Relatividad General alrededor de un agujero negro en rotación (métrica de Kerr) directamente en el navegador, calculando tensores, trayectorias geodésicas y radiación en tiempo real sin servidor.",
      architecture: [
        "Pipeline WebGL 2.0 y Three.js r160 con shaders GLSL personalizados para ray-marching relativista y emisión del disco de acreción.",
        "Evaluación exacta del tensor métrico de Boyer-Lindquist g_mu_nu(r, theta) calculada en tiempo real en unidades geométricas (G = c = 1).",
        "Integrador numérico Runge-Kutta de 4º orden (RK4) para geodésicas temporales y nulas, procesando órbitas zoom-whirl, precesión absidal y circularización ISCO.",
        "Modelo de transporte radiativo de disco delgado de Novikov-Thorne con teorema de Liouville (I_obs = g^4 * I_em) para beaming Doppler y corrimiento al rojo gravitacional.",
        "Osciloscopios de diagnóstico interactivo para el potencial efectivo V_eff(r) y retratos de fase simplécticos.",
      ],
      tradeoff:
        "Ejecutar el pipeline completo de relatividad numérica en shaders WebGL y JavaScript maximiza la portabilidad y accesibilidad (cero infraestructura de servidor), sacrificando la altísima precisión de simulaciones masivas distribuidas de magnetohidrodinámica relativista (GRMHD).",
      lesson:
        "Los invariantes matemáticos (como el escalar de Kretschmann, la energía conservada E y el momento angular L_z) deben actuar como pruebas unitarias continuas y salvaguardas de estabilidad numérica en simulaciones físicas en tiempo real.",
      validateNext:
        "Repite la misma órbita con la mitad del paso de integración y compara la deriva de la energía y del momento angular.",
    },
    "crowdsafe-physics": {
      problem:
        "Estudio de investigación en dinámica de peatones y simulaciones de evacuación, proporcionando experimentos reproducibles sobre mecánica de contacto humano, dinámicas de pánico y cuellos de botella arquitectónicos en salidas.",
      architecture: [
        "Motor físico que implementa el modelo de fuerzas sociales Helbing-Farkas-Vicsek (HFV) con fuerzas elásticas, friccionales y socio-psicológicas.",
        "Backend en FastAPI con WebSockets para transmisión de frames en tiempo real, telemetría e inspección de estados de simulación.",
        "Editor de escenarios interactivo que permite diseñar muros, columnas, salidas y zonas de generación de agentes en tiempo real.",
        "Motor de comparación A/B con semillas idénticas para experimentación controlada, barrido de parámetros y análisis de sensibilidad.",
        "Módulo de validación empírica contra el benchmark de datos HERMES con herramientas CLI reproducibles.",
      ],
      tradeoff:
        "Los modelos microscópicos de fuerzas sociales capturan con realismo el agrupamiento por pánico y los arcos de bloqueo en salidas, pero su coste computacional escala de forma cuadrática O(N^2) con la densidad sin particionado espacial.",
      lesson:
        "Separa la edición de escenarios, la integración física numérica y la telemetría en pipelines desacoplados para que la configuración experimental sea totalmente determinista y reproducible.",
      validateNext:
        "Mantén la semilla y el número de peatones. Cambia solo el ancho de la salida y compara la duración de la evacuación y la densidad junto a la puerta.",
    },
    fluenttube: fluenttubeByLang.es.study,
    "reservation-microsystem": {
      problem:
        "Dos personas pueden ver la misma hora libre. Al confirmar, solo una debe obtener la cita.",
      architecture: [
        "Next.js 16 App Router y React 19 impulsan un asistente de reserva en 4 pasos (con persistencia de borrador tras OAuth, autoasignación balanceada, pase QR SVG ISO/IEC 18004 y exportación .ics/Google Calendar) junto a un portal /admin protegido por rol.",
        "Dentro de la transacción de Prisma, withImmediateLock obtiene el turno de escritura de SQLite con una actualización sin cambios en BusinessSettings. Después compruebo de nuevo la disponibilidad.",
        "Eventos SSE filtrados en servidor (/api/events) para evitar filtraciones de PII entre roles, junto con Web Push nativo sin dependencias (RFC 8292 VAPID ES256 y RFC 8291 aes128gcm sobre node:crypto) respaldado por una bandeja persistente PushDelivery con recordatorios automáticos de 24h y 2h.",
        "Sesiones HttpOnly HMAC-SHA256 con revocación por sessionVersion, nonces CSRF en Google OAuth, protección SSRF, limitación de tasa consciente de proxies, tope de reservas activas y bloqueo automático tras 2 inasistencias.",
        "Despliegue Docker ligero sobre node:24-alpine (límite de 650m en 127.0.0.1:3000) con respaldos rotativos preventivos de SQLite y recuperación automática con prisma migrate deploy al iniciar.",
      ],
      tradeoff:
        "SQLite permite un escritor a la vez. Mantener corta la transacción reduce la espera de otras reservas.",
      lesson:
        "En la prueba de concurrencia, dos solicitudes para la misma franja producen una cita y un BookingConflictError con estado HTTP 409. Un error de bloqueo de SQLite haría fallar la prueba.",
      validateNext:
        "Envía dos solicitudes a la vez para la última cita. Comprueba que se guarda una sola reserva y que la otra solicitud recibe un conflicto HTTP 409.",
    },
    "inside-link": {
      problem:
        "Quería compartir una sola dirección para mi CV y poder actualizar los archivos sin volver a imprimir los códigos QR. Para los proyectos también necesitaba reunir la demo, el código y el caso de estudio.",
      architecture: [
        "En el panel edito los destinos y las reglas de cada enlace. Solo mi cuenta de GitHub puede administrar el directorio.",
        "Next.js consulta el enlace en Turso mediante Drizzle. Según su configuración, redirige al visitante o muestra una ficha con varias acciones.",
        "El directorio registra clics sin cookies de seguimiento. Los enlaces protegidos utilizan una cookie funcional para recordar el acceso.",
      ],
      tradeoff:
        "Puedo comparar clics por origen, pero no saber cuántas personas distintas volvieron en otra sesión.",
      lesson:
        "Separar la dirección pública del archivo de destino me permite actualizar el CV sin cambiar el enlace que ya compartí.",
      requestFlow:
        "Al abrir /resume, el servidor compara los idiomas preferidos del navegador con las reglas del enlace. Si ninguno coincide, usa el PDF predeterminado.",
      validateNext:
        "Con los datos de ejemplo, abre /resume con es-BO, de-DE y fr-FR. Comprueba el destino de cada redirección 307. Debes obtener el CV en español, alemán e inglés, respectivamente.",
    },
    "explora-bolivia": {
      problem:
        "Aplicación web de exploración turística en Bolivia que requiere una presentación intuitiva de atractivos y un esquema relacional estructurado para su catálogo.",
      architecture: [
        "Next.js y componentes Shadcn componen la capa de presentación modular.",
        "NestJS define el límite de backend independiente, con TypeORM y PostgreSQL para persistencia transaccional.",
        "Entornos contenerizados con Docker y automatización con GitLab para validación reproducible.",
      ],
      tradeoff:
        "Separar de forma estricta frontend y backend permite la evolución independiente de servicios, asumiendo el mantenimiento de contratos de API. El modelado relacional garantiza consistencia pero requiere migraciones ordenadas.",
      lesson:
        "Diseña el modelo de datos y el contrato de API en conjunto: cómo se define un destino, cómo se consulta y qué capa es responsable de su validación.",
      requestFlow:
        "Next.js presenta el catálogo de lugares. La API de NestJS consulta las relaciones entre los datos turísticos en PostgreSQL mediante TypeORM.",
      validateNext:
        "Prueba un lugar sin imagen y otro sin descripción. Comprueba que ambos se puedan identificar y abrir desde el catálogo.",
    },
    "maxi-basquet": {
      problem:
        "Sistema integral para torneos internacionales de baloncesto que gestiona calendarios deportivos, planteles de equipos y tablas de posiciones con flujos administrativos claros.",
      architecture: [
        "Aplicación monolítica modular construida con Django y Python.",
        "Persistencia relacional en PostgreSQL y diseño de interfaz con Bootstrap.",
        "Revisión de flujo de datos completo: desde la validación de formularios hasta las restricciones de integridad en base de datos.",
      ],
      tradeoff:
        "Un framework unificado como Django simplifica los despliegues y acelera el desarrollo, aunque interacciones complejas en vivo pueden demandar código de cliente adicional conforme crece el proyecto.",
      lesson:
        "Centraliza las reglas de competición en la capa de aplicación y delega los invariantes en restricciones de base de datos. Cada envío debe reflejar una operación de dominio válida.",
      requestFlow:
        "Django valida los datos del partido antes de guardarlos en PostgreSQL. La tabla de posiciones permite contrastar el resultado con el resto del torneo.",
      validateNext:
        "Corrige el marcador de un partido y revisa la clasificación. La corrección debe sustituir el resultado anterior sin sumar un segundo partido.",
    },
    "long-old-live": {
      problem:
        "Sitio web enfocado en el bienestar de adultos mayores, con rutinas de acondicionamiento muscular y actividades de estimulación cognitiva guiadas.",
      architecture: [
        "Interfaz desarrollada con JavaScript nativo (vanilla), HTML semántico y estilos CSS/Bootstrap.",
        "Firebase como plataforma de backend y almacenamiento de datos.",
        "Separación nítida entre la renderización del DOM, la interacción del usuario y las llamadas a servicios externos en lugar de mezclar lógica en eventos.",
      ],
      tradeoff:
        "Utilizar primitivas estándar del navegador elimina la sobrecarga de frameworks, pero requiere disciplina rigurosa para mantener el estado y la modularidad a medida que la aplicación crece.",
      lesson:
        "Comienza siempre con HTML semántico accesible y añade interactividad mediante módulos pequeños y testeables. En servicios accesibles desde el cliente, audita las reglas de acceso con independencia de los controles visuales.",
      requestFlow:
        "Al elegir una actividad, JavaScript actualiza la vista. La lógica de acceso a Firebase se mantiene separada de los controles de la página.",
      validateNext:
        "Amplía el texto al 200 % y abre una rutina usando solo el teclado. Comprueba que se vea el foco y que las instrucciones sigan completas.",
    },
  },
  de: {
    "my-portfolio": {
      problem:
        "Viele Entwickler-Portfolios bleiben statische Broschüren ohne nachvollziehbare Architekturentscheidungen, inkonsistente Übersetzungen oder unsichere Inline-Skripte. cristianarando.dev begegnet dem als deterministische 5-Sprachen-Plattform mit einem beleggestützten Digital Twin.",
      architecture: [
        "Astro erzeugt statische Seiten in fünf Sprachen, MDX-Artikel, RSS-Feeds, /llms.txt und Suchindizes. Sharp rendert Open-Graph-Bilder mit 1200 × 630 Pixeln aus SVG-Vorlagen.",
        "Die Content Security Policy blockiert Inline-JavaScript. Vercel leitet Anfragen an die Startadresse anhand von Accept-Language weiter.",
        "Hybride RAG-Pipeline aus lexikalischem BM25-Ranking, Int8-quantisierten BGE-M3-Vektoren und Zitat-Verifikation über Cloudflare Workers AI.",
        "Automatisierte CI-Prüfungen (check-i18n, tsc --noEmit, rag:eval sowie Post-Build-JSDOM-Auditor) zur Absicherung aller HTML-, XML- und CSP-Invarianten.",
      ],
      tradeoff:
        "Der Build für fünf Sprachen und die Prüfung jeder Seite mit JSDOM kosten zusätzliche Zeit in der CI. Die Prüfungen erkennen defekte Links, fehlende Metadaten und Inline-Skripte vor der Veröffentlichung.",
      lesson:
        "Dieselben Ingenieursmaßstäbe wie bei Produktivsystemen anzulegen — mit testbaren i18n-, Sicherheits- und Retrieval-Verträgen — macht Architekturqualität unmittelbar prüfbar.",
      validateNext:
        "Suche zuerst auf Deutsch und dann in allen Sprachen nach „Kerr“. Prüfe, ob die Zielsprache zur Anzeige passt.",
    },
    microstore: {
      problem:
        "Bestellt ein Kunde das letzte Stück online, muss die Kasse der Filiale erkennen können, ob es vor Ort noch verkauft werden darf.",
      architecture: [
        "Der React-Katalog fragt den Preis für Lieferung oder Abholung bei der Hono-API ab, bevor die Bestellung an WhatsApp übergeben wird.",
        "Katalog, Kasse und Warenwirtschaft nutzen dieselbe SQLite-Datenbank. Jede Filiale erfasst ihren physischen Bestand und ihre reservierten Mengen.",
        "Server-Sent Events melden dem Personal neue Bestellungen. Nach einem Verbindungsabbruch kann die Kasse einen Verkauf mit demselben Idempotenzschlüssel wiederholen, ohne ihn doppelt zu buchen.",
      ],
      tradeoff:
        "Ein Node.js-Prozess und SQLite vereinfachen den Betrieb. Da SQLite jeweils nur einen Schreibzugriff zulässt, müssen Transaktionen für Verkäufe und Umlagerungen kurz bleiben.",
      lesson:
        "Getrennte Buchungen für Reservierungen und Verkäufe zeigen, wie viele Stücke im Regal liegen und wie viele davon noch verkauft werden können.",
      requestFlow:
        "Der Shop berechnet den Betrag vor dem Öffnen von WhatsApp. Die Filiale unterscheidet reservierte und frei verkäufliche Artikel.",
      validateNext:
        "Unterbrich den Verkauf nach der Zahlung und wiederhole ihn mit demselben Idempotenzschlüssel. Prüfe Zahlung und Bestandsabgang auf Duplikate.",
    },
    "onelink-saas": {
      problem:
        "Ich wollte eine Profilseite mit Länderstatistiken und Aboverwaltung anbieten, ohne dass die Klickauswertung die Navigation verzögert.",
      architecture: [
        "Turborepo-Monorepo mit Next.js 16 (React 19 App Router), Server-Komponenten und ISR für personalisierte Profile.",
        "NestJS verwaltet Tarife und Abos über Stripe und stellt Links zu PDF-Rechnungen bereit.",
        "Duale Datenbankarchitektur: PostgreSQL 16 mit Prisma 6 für relationale Daten und TimescaleDB-Hypertables für Telemetrie.",
        "Redis 7 Stack für Cache-Aside-Leseoperationen und BullMQ für asynchrone Klick- und Audit-Log-Verarbeitung.",
        "Das Dashboard gruppiert Klicks nach Link und Besuche nach Land.",
      ],
      tradeoff:
        "TimescaleDB-Hypertables ermöglichen automatische Partitionierung und schnelle Aggregationen, verlangen aber separates Schema-Management neben Prisma. Cache-Aside mit Redis garantiert minimale Latenz, erfordert aber strikte Invalidierung bei Profilaktualisierungen.",
      lesson:
        "Trennen Sie zeitkritische Profilabfragen durch asynchrone Warteschlangen von analytischen Schreibvorgängen. Bei hohem Nutzeraufkommen darf Telemetrie niemals die Antwortzeit blockieren.",
      validateNext:
        "Verzögere im Test die Statistikverarbeitung und prüfe, ob sich das Ziel bereits vor der Erfassung des Klicks öffnet.",
    },
    "kerr-spacetime-workstation": {
      problem:
        "Physikalisch exakte Echtzeit-Visualisierung allgemeinrelativistischer Effekte um ein rotierendes Schwarzes Loch (Kerr-Metrik) direkt im Browser, ohne externe Serverinfrastruktur.",
      architecture: [
        "WebGL 2.0 und Three.js r160 Pipeline mit maßgeschneiderten GLSL-Shadern für relativistisches Ray-Marching und Akkretionsscheiben-Strahlung.",
        "Exakte Berechnung des Boyer-Lindquist-Metriktensors g_mu_nu(r, theta) in geometrischen Einheiten (G = c = 1).",
        "Numerischer Runge-Kutta-Integrator 4. Ordnung (RK4) für Geodäten zur Abbildung von Zoom-Whirl-Orbits und Präzession.",
        "Novikov-Thorne-Strahlungstransportmodell mit Liouville-Theorem (I_obs = g^4 * I_em) für Doppler-Beaming und Gravitationsrotverschiebung.",
        "Interaktive Oszilloskope für effektives Potential V_eff(r) und Phasenraum-Analysen.",
      ],
      tradeoff:
        "Die Ausführung der gesamten relativistischen Berechnungen in Shadern und WebGL maximiert Barrierefreiheit und Portabilität, limitiert jedoch die Integrationsgenauigkeit im Vergleich zu verteilten GRMHD-Supercomputer-Simulationen.",
      lesson:
        "Mathematische Invarianten wie der Kretschmann-Skalar, Energieerhaltung E und Drehimpuls L_z müssen als fortlaufende Stabilitätsprüfungen in Echtzeitsimulationen dienen.",
      validateNext:
        "Halbiere die Schrittweite für dieselbe Umlaufbahn und vergleiche die Abweichungen bei Energie und Drehimpuls.",
    },
    "crowdsafe-physics": {
      problem:
        "Forschungsumgebung für Fußgängerdynamik und Evakuierungssimulationen zur Erforschung menschlicher Kontaktmechanik, Panikdynamiken und architektonischer Engpässe.",
      architecture: [
        "Physik-Engine nach dem Social-Force-Modell von Helbing-Farkas-Vicsek (HFV) mit elastischen, Reibungs- und Sozialkräften.",
        "FastAPI-Backend mit WebSockets für Echtzeit-Streaming von Frames, Telemetrie und Simulationssteuerung.",
        "Interaktiver Szenario-Editor zur geometrischen Erstellung von Wänden, Säulen, Ausgängen und Spawn-Zonen.",
        "A/B-Vergleichs-Engine mit einheitlichem Zufallssamen für Parametersweeps und Sensitivitätsanalysen.",
        "Empirische Validierungsmodule gegen das HERMES-Referenzdataset mit reproduzierbaren CLI-Werkzeugen.",
      ],
      tradeoff:
        "Mikroskopische Partikelmodelle erfassen Panikcluster und Bogenbildung an Ausgängen präzise, skalieren jedoch quadratisch O(N^2) mit der Dichte ohne Raumpartitionierung.",
      lesson:
        "Trennen Sie Szenario-Erstellung, numerische Integration und Telemetrieaufzeichnung in voneinander unabhängige Pipelines für vollständige Reproduzierbarkeit.",
      validateNext:
        "Behalte Startwert und Personenzahl bei. Ändere nur die Ausgangsbreite und vergleiche Räumungszeit und Dichte an der Tür.",
    },
    fluenttube: fluenttubeByLang.de.study,
    "reservation-microsystem": {
      problem:
        "Zwei Personen können denselben freien Termin sehen. Nur eine darf ihn buchen.",
      architecture: [
        "Next.js 16 App Router und React 19 steuern einen 4-stufigen Buchungsassistenten (mit OAuth-Entwurfspersistenz, automatischer Lastverteilung, ISO/IEC-18004-SVG-QR-Pass und .ics-/Google-Calendar-Export) sowie ein rollengeschütztes /admin-Portal.",
        "Innerhalb der Prisma-Transaktion sichert sich withImmediateLock den Schreibzugriff in SQLite durch ein Update von BusinessSettings ohne Wertänderung. Erst danach prüfe ich die Verfügbarkeit erneut.",
        "Serverseitig gefiltertes SSE (/api/events) gegen rollenübergreifende PII-Lecks, kombiniert mit abhängigkeitsfreiem nativem RFC-8292-VAPID-ES256- und RFC-8291-aes128gcm-Web-Push über node:crypto und einer persistenten PushDelivery-Outbox für automatische 24h-/2h-Erinnerungen.",
        "Gehärtete HMAC-SHA256-HttpOnly-Sitzungen mit sessionVersion-Widerruf, Google-OAuth-CSRF-Nonces, SSRF-Schutz, Proxy-bewusstem Rate-Limiting, Anti-Hoarding-Buchungslimits und 2-Strike-No-Show-Sperre.",
        "Speicherschonendes node:24-alpine-Docker-Deployment (650m Limit, 127.0.0.1:3000) mit rotierenden SQLite-Backups und prisma-migrate-deploy-Wiederherstellung beim Start.",
      ],
      tradeoff:
        "SQLite erlaubt jeweils nur einen Schreibzugriff. Kurze Transaktionen verkürzen die Wartezeit für andere Buchungen.",
      lesson:
        "Der Test mit zwei gleichzeitigen Anfragen erwartet eine Buchung und einen BookingConflictError mit HTTP-Status 409. Ein SQLite-Sperrfehler würde den Test scheitern lassen.",
      validateNext:
        "Sende zwei gleichzeitige Anfragen für den letzten Termin. Prüfe, dass nur eine Buchung gespeichert wird und die andere Anfrage HTTP 409 erhält.",
    },
    "inside-link": {
      problem:
        "Externe Link-Shortener und Link-in-Bio-Dienste bündeln häufig Tracking-Skripte, Cookies und Abo-Grenzen und zersplittern die Projektpräsentation. InsideLink löst dies als selbst gehostete Kurzlink-Engine und öffentliches Link-Verzeichnis unter eigener Domain (links.cristianarando.dev), das direkte Weiterleitungen, kompakte HUB-Karten und datenschutzfreundliche Analytik unter Einzelbetreiber-Kontrolle vereint.",
      architecture: [
        "Next.js 16 und React 19 treiben das öffentliche Verzeichnis, den Slug-Resolver und den Admin-Bereich über Drizzle ORM und Turso/libSQL an, mit Single-Owner-Zugriff via Better-Auth und GitHub OAuth.",
        "Verwaltbare dynamische Kategorien mit manueller redaktioneller Sortierung und Cursor-Pagination, kombiniert mit konfigurierbaren Ansichten des öffentlichen Verzeichnisses (Grouped, Bento, Grid und List).",
        "Kompakte monochrome HUB-Karten (400px) mit eigenen Vektorillustrationen je Projekt, optionalen Technik- und Galerie-Bereichen (Opt-in) sowie einem überarbeiteten Admin-Editor mit Live-1:1-Vorschau.",
        "Intelligentes bedingtes Routing (Accept-Language, Gerät, Betriebssystem, Land, Zeitplanung und Ablaufregeln) sowie PIN-geschützte Tresore mit scrypt-Hashing und Rate-Limiting.",
        "Integriertes SVG/PNG-QR-Studio, dynamische Open-Graph-Generierung, nicht-destruktives JSON-Backup & Restore sowie Privacy-First-Analytik ohne Cookies oder IP-Speicherung.",
      ],
      tradeoff:
        "Die Beschränkung auf einen Einzelbetreiber und die Datenhaltung in Turso/libSQL samt JSON-Backup/Restore vermeiden Multi-Tenant-Komplexität und externe SaaS-Abhängigkeiten, richten das System aber bewusst auf persönliche Infrastruktur statt auf Multi-Tenant-Betrieb aus. Der Verzicht auf Cookies und IP-Adressen stärkt den Datenschutz, schließt jedoch sitzungsübergreifende Nutzerzählung aus.",
      lesson:
        "Redaktionelle Abläufe (manuelle Sortierung, optionale HUB-Abschnitte und Live-1:1-Vorschau) mit derselben Konsequenz zu entwerfen wie bedingtes Routing, kryptografischen PIN-Schutz und nicht-destruktive Backups hält das Link-Verzeichnis wartbar und vollständig vom Hauptportfolio entkoppelt.",
      requestFlow:
        "Bei /resume gleicht der Server die Sprachen des Browsers mit den Linkregeln ab. Ohne Treffer wird das Standard-PDF verwendet.",
      validateNext:
        "Teste /resume mit den Beispieldaten für es-BO, de-DE und fr-FR. Die 307-Weiterleitungen sollten zum spanischen, deutschen und englischen Lebenslauf führen.",
    },
    "explora-bolivia": {
      problem:
        "Webanwendung zur Erkundung von Reisezielen in Bolivien mit übersichtlicher Präsentation und strukturierter Persistenz.",
      architecture: [
        "Next.js und Shadcn-Komponenten für eine modulare Präsentationsschicht.",
        "NestJS als unabhängiger Backend-Dienst mit TypeORM und PostgreSQL für relationale Datenhaltung.",
        "Docker-Container und GitLab-Pipelines für reproduzierbare Entwicklung und automatisierte Tests.",
      ],
      tradeoff:
        "Die klare Trennung zwischen Frontend und Backend ermöglicht unabhängige Skalierung, erfordert jedoch die Pflege getrennter Schnittstellenverträge.",
      lesson:
        "Entwickeln Sie Datenmodell und Schnittstellenvertrag gemeinsam: Wie ein Ziel definiert ist, wie es geladen wird und welche Schicht validiert.",
      requestFlow:
        "Next.js zeigt die Reiseziele an. Die NestJS-API liest verknüpfte Daten über TypeORM aus PostgreSQL.",
      validateNext:
        "Teste einen Ort ohne Foto und einen ohne Beschreibung. Beide sollten im Katalog erkennbar und erreichbar bleiben.",
    },
    "maxi-basquet": {
      problem:
        "Turnierverwaltungssystem für internationalen Basketball zur Organisation von Mannschaften, Spielerstatistiken und Spielplänen.",
      architecture: [
        "Django- und Python-Anwendung mit modularem Aufbau.",
        "PostgreSQL für relationale Speicherung und Bootstrap für das Interface-Design.",
        "Durchgängiger Datenfluss von der Formularvalidierung bis zu Datenbank-Constraints.",
      ],
      tradeoff:
        "Ein monolithisches Framework wie Django vereinfacht Entwicklung und Betrieb, erfordert bei interaktiven Echtzeitfunktionen jedoch zusätzlichen Client-Code.",
      lesson:
        "Verankern Sie Wettbewerbsregeln in einer sauberen Anwendungsschicht und nutzen Sie Datenbankbeschränkungen für fundamentale Invarianten.",
      requestFlow:
        "Django prüft die Spieldaten vor dem Speichern in PostgreSQL. Die Tabelle zeigt das Ergebnis im Turnierverlauf.",
      validateNext:
        "Korrigiere einen Spielstand und prüfe die Tabelle. Das Spiel darf nur einmal zählen.",
    },
    "long-old-live": {
      problem:
        "Gesundheits- und Bewegungsworkstation für Senioren mit strukturierten Muskel- und Gedächtnisübungen.",
      architecture: [
        "Entwicklung mit nativem JavaScript (Vanilla), semantischem HTML und CSS/Bootstrap.",
        "Firebase als Cloud-Backend für Benutzerdaten.",
        "Saubere Trennung von DOM-Rendering, Nutzerinteraktion und Backend-Diensten.",
      ],
      tradeoff:
        "Der Verzicht auf Frameworks reduziert Ladezeiten und Komplexität, erfordert jedoch disziplinierte Modulstrukturen bei wachsender Funktionsvielfalt.",
      lesson:
        "Beginnen Sie mit barrierefreiem semantischem HTML und ergänzen Sie Funktionalität in kleinen Modulen. Prüfen Sie Zugriffsregeln unabhängig von der UI.",
      requestFlow:
        "Bei der Auswahl einer Aktivität aktualisiert JavaScript die Ansicht. Der Firebase-Zugriff ist von den Bedienelementen getrennt.",
      validateNext:
        "Öffne eine Übung bei 200 % Zoom per Tastatur. Prüfe, ob Fokus und Anleitung vollständig sichtbar bleiben.",
    },
  },
  ru: {
    "my-portfolio": {
      problem:
        "Портфолио инженеров часто остаются статичными визитками со скрытыми архитектурными решениями, рассинхронизированными переводами или небезопасными встроенными скриптами. cristianarando.dev решает эту задачу как детерминированная система на 5 языков с Цифровым двойником, опирающимся на проверяемые источники.",
      architecture: [
        "Astro генерирует статические страницы на пяти языках, статьи MDX, RSS-ленты, /llms.txt и поисковые индексы. Sharp создаёт изображения Open Graph размером 1200 × 630 из SVG-шаблонов.",
        "Политика безопасности контента блокирует встроенный JavaScript. Vercel перенаправляет запросы к корневому адресу по заголовку Accept-Language.",
        "Гибридный движок RAG, объединяющий лексический поиск BM25, квантованные эмбеддинги BGE-M3 (Int8) и верификацию цитат через Cloudflare Workers AI.",
        "Автоматизированный контроль качества в CI (check-i18n, tsc --noEmit, оффлайн-оценка rag:eval и пост-сборочный JSDOM-аудитор HTML/XML/CSP).",
      ],
      tradeoff:
        "Сборка пяти языковых версий и проверка каждой страницы через JSDOM требуют дополнительного времени в CI. Проверки выявляют неработающие ссылки, недостающие метаданные и встроенные скрипты до публикации.",
      lesson:
        "Применение тех же инженерных стандартов и автотестов к собственному портфолио превращает документацию системных компромиссов в проверяемый артефакт.",
      validateNext:
        "Найди «Kerr» сначала на русском, затем на всех языках. Проверь, что язык страницы совпадает с меткой результата.",
    },
    microstore: {
      problem:
        "Когда покупатель заказывает последний экземпляр товара онлайн, кассиру нужно знать, можно ли ещё продать его в магазине.",
      architecture: [
        "Витрина на React запрашивает итоговую сумму для доставки или самовывоза через API на Hono, прежде чем передать заказ в WhatsApp.",
        "Каталог, касса и склад используют общую базу SQLite. В каждом филиале отдельно учитываются физические остатки и зарезервированное количество.",
        "Серверные события (SSE) оповещают персонал о новых заказах. После обрыва связи касса может повторить запрос с тем же ключом идемпотентности без двойного списания.",
      ],
      tradeoff:
        "Одного процесса Node.js и базы SQLite достаточно для установки в магазине. SQLite допускает только одну операцию записи одновременно, поэтому транзакции продаж и перемещения товаров должны быть короткими.",
      lesson:
        "Раздельный учёт резервов и продаж показывает, сколько товара лежит на полке и сколько ещё можно предложить следующему покупателю.",
      requestFlow:
        "Магазин рассчитывает сумму до перехода в WhatsApp. Филиал ведёт раздельный учёт зарезервированных и доступных товаров.",
      validateNext:
        "Прерви продажу после оплаты и повтори её с тем же ключом идемпотентности. Проверь, что оплата и списание товара прошли один раз.",
    },
    "onelink-saas": {
      problem:
        "Я хотел, чтобы авторы делились одной страницей, видели статистику по странам и управляли подписками, а учёт кликов не задерживал переходы.",
      architecture: [
        "Монорепозиторий Turborepo на базе Next.js 16 (React 19 App Router) с Server Components и ISR для профилей.",
        "NestJS управляет тарифами и подписками через Stripe и предоставляет ссылки на счета в PDF.",
        "Двухуровневая база данных: PostgreSQL 16 с Prisma 6 для бизнес-сущностей и TimescaleDB для временных рядов кликов.",
        "Redis 7 Stack с паттерном cache-aside для чтения профилей и очередями BullMQ для асинхронной аналитики и аудита.",
        "Панель группирует клики по ссылкам и посещения по странам.",
      ],
      tradeoff:
        "TimescaleDB Hypertables обеспечивает автоматическое секционирование и быструю агрегацию, но требует отдельного управления схемой параллельно с Prisma. Redis гарантирует минимальную задержку, требуя четкой инвалидации при обновлении профиля.",
      lesson:
        "Изолируйте критический путь чтения профилей от аналитической записи через очереди сообщений. Аналитика не должна влиять на время отклика страницы.",
      validateNext:
        "Замедли обработку статистики в тесте. Открывается ли ссылка до завершения обработки клика?",
    },
    "kerr-spacetime-workstation": {
      problem:
        "Интерактивная физическая визуализация эффектов общей теории относительности вокруг вращающейся черной дыры (метрика Керра) в браузере без использования серверных вычислений.",
      architecture: [
        "Конвейер WebGL 2.0 и Three.js r160 с шейдерами GLSL для релятивистского трассирования лучей и свечения аккреционного диска.",
        "Точный расчет тензора метрики Бойера-Линдквиста g_mu_nu(r, theta) в реальном времени в геометрических единицах (G = c = 1).",
        "Численный интегратор Рунге-Кутты 4-го порядка (RK4) для времениподобных и светоподобных геодезических (орбиты zoom-whirl, прецессия).",
        "Релятивистская модель тонкого диска Новикова-Торна с теоремой Лиувилля (I_obs = g^4 * I_em) для эффекта Доплера и гравитационного красного смещения.",
        "Интерактивные осциллографы эффективного потенциала V_eff(r) и фазовых портретов.",
      ],
      tradeoff:
        "Выполнение релятивистских расчетов в шейдерах WebGL обеспечивает максимальную доступность и кроссплатформенность, но уступает в абсолютной точности тяжелым распределенным кодам GRMHD.",
      lesson:
        "Математические инварианты (скаляр Кречмана, сохранение энергии E и углового момента L_z) должны служить непрерывными тестами устойчивости симуляции.",
      validateNext:
        "Уменьши шаг интегрирования вдвое для той же орбиты и сравни отклонения энергии и углового момента.",
    },
    "crowdsafe-physics": {
      problem:
        "Исследовательская среда для анализа пешеходной динамики и эвакуации людей, моделирующая контактную механику, панику и сужения выходов.",
      architecture: [
        "Физический движок на базе модели социальных сил Хельбинга-Фаркаша-Вичека (HFV) с упругими и фрикционными взаимодействиями.",
        "Сервер на FastAPI с поддержкой WebSockets для передачи кадров, телеметрии и управления ходом симуляции.",
        "Интерактивный редактор геометрии для создания стен, колонн, выходов и зон спавна агентов.",
        "Модуль A/B сравнения сценариев с фиксацией генератора случайных чисел для анализа чувствительности параметров.",
        "Эмпирическая валидация результатов по эталонному датасету HERMES с консольными утилитами.",
      ],
      tradeoff:
        "Микроскопические модели точно отражают заторы и паническое арочное запирание у дверей, однако вычислительная сложность растет квадратично O(N^2) без пространственного разбиения.",
      lesson:
        "Разделяйте создание сценариев, физический расчет и запись метрик на независимые этапы для обеспечения полной воспроизводимости экспериментов.",
      validateNext:
        "Сохрани начальное значение генератора и число людей. Измени только ширину выхода и сравни время эвакуации и плотность у двери.",
    },
    fluenttube: fluenttubeByLang.ru.study,
    "reservation-microsystem": {
      problem:
        "Два человека могут видеть одно свободное время. Подтвердить запись должен только один.",
      architecture: [
        "Next.js 16 App Router и React 19 реализуют 4-шаговый мастер записи клиентов (с сохранением черновика через OAuth, балансировкой автоназначения, цифровым QR-пропуском ISO/IEC 18004 SVG и экспортом в .ics/Google Calendar) и защищенный ролями портал /admin.",
        "В транзакции Prisma функция withImmediateLock получает право записи в SQLite, обновляя BusinessSettings без изменения значений. Затем я повторно проверяю доступность времени.",
        "Серверная фильтрация SSE (/api/events) для изоляции персональных данных по ролям и нативный Web Push без внешних зависимостей (RFC 8292 VAPID ES256 и RFC 8291 aes128gcm на node:crypto) с персистентной очередью PushDelivery и автонапоминаниями за 24ч и 2ч.",
        "Защищенные HMAC-SHA256 HttpOnly-сессии с отзывом через sessionVersion, CSRF-нонсы Google OAuth, SSRF-фильтры, rate limiting с учетом прокси, лимит активных записей и блокировка после 2 неявок.",
        "Экономичный Docker-контейнер node:24-alpine (лимит 650m, привязка 127.0.0.1:3000) с ротацией превентивных бэкапов SQLite и автоматическим применением миграций prisma migrate deploy при старте.",
      ],
      tradeoff:
        "SQLite допускает только одну операцию записи одновременно. Короткие транзакции сокращают ожидание для других клиентов.",
      lesson:
        "В тесте два параллельных запроса на одно время дают одну запись и один BookingConflictError с кодом HTTP 409. При ошибке блокировки SQLite тест не пройдёт.",
      validateNext:
        "Отправь два одновременных запроса на последнее время. Проверь, что создана одна запись, а второй запрос получил HTTP 409.",
    },
    "inside-link": {
      problem:
        "Сторонние сервисы коротких ссылок и link-in-bio обычно перегружены трекерами, cookies и тарифными ограничениями, размывая подачу проектов. InsideLink решает это как самостоятельный движок коротких ссылок и публичный каталог на собственном домене (links.cristianarando.dev), объединяя прямые редиректы, компактные HUB-карточки и приватную аналитику под управлением одного владельца.",
      architecture: [
        "Next.js 16 и React 19 обслуживают публичный каталог, резолвер слагов и административную панель поверх Drizzle ORM и Turso/libSQL с однопользовательским доступом через Better-Auth и GitHub OAuth.",
        "Управляемые динамические категории с ручным редакционным порядком и курсорной пагинацией, а также настраиваемые режимы публичного каталога (Grouped, Bento, Grid и List).",
        "Компактные монохромные HUB-карточки (400px) с авторскими векторными иллюстрациями для проектов, опциональными техническими и галерейными секциями (opt-in) и обновлённым редактором с живым предпросмотром 1:1.",
        "Умная условная маршрутизация (Accept-Language, устройство, ОС, страна, расписание и срок действия) и защищённые PIN-хранилища с хешированием scrypt и rate limiting.",
        "Встроенная QR-студия SVG/PNG, динамическая генерация Open Graph, неразрушающее резервное копирование и восстановление в JSON, а также privacy-first аналитика без cookies и хранения IP.",
      ],
      tradeoff:
        "Ограничение доступа одним владельцем и хранение состояния в Turso/libSQL с JSON Backup & Restore избавляют от мультитенантной сложности и внешних SaaS-зависимостей, намеренно ориентируя систему на личную инфраструктуру. Отказ от cookies и сохранения IP защищает приватность посетителей ценой отсутствия межсессионного учёта уникальных пользователей.",
      lesson:
        "Отношение к редакционному процессу (ручной порядок категорий, opt-in секции и предпросмотр 1:1 в реальном времени) с той же инженерной строгостью, что к условной маршрутизации, криптографической защите PIN и неразрушающим бэкапам, сохраняет каталог поддерживаемым и независимым от основного портфолио.",
      requestFlow:
        "Для /resume сервер сопоставляет языки браузера с правилами ссылки. Если совпадений нет, он выбирает PDF по умолчанию.",
      validateNext:
        "На тестовых данных запроси /resume с es-BO, de-DE и fr-FR. Проверь, что ответы 307 ведут на резюме на испанском, немецком и английском соответственно.",
    },
    "explora-bolivia": {
      problem:
        "Туристический веб-сервис по достопримечательностям Боливии с каталогом маршрутов и структурированным хранением данных.",
      architecture: [
        "Next.js и библиотека Shadcn для построения модульного пользовательского интерфейса.",
        "Серверный контур на NestJS с TypeORM и базой данных PostgreSQL для транзакционной надежности.",
        "Контейнеризация в Docker и пайплайны GitLab для автоматизированного тестирования.",
      ],
      tradeoff:
        "Разделение на фронтенд и бэкенд упрощает независимое масштабирование, но увеличивает количество контрактов API.",
      lesson:
        "Проектируйте модель данных и контракт API совместно: формат представления сущности, методы выборки и слой валидации.",
      requestFlow:
        "Next.js показывает каталог мест. API на NestJS получает связанные записи из PostgreSQL через TypeORM.",
      validateNext:
        "Добавь одно место без фото и другое без описания. Проверь, что оба можно найти и открыть в каталоге.",
    },
    "maxi-basquet": {
      problem:
        "Платформа управления международными турнирами по баскетболу, регламентом соревнований, составами команд и расписанием матчей.",
      architecture: [
        "Модульное веб-приложение на стеке Django и Python.",
        "Реляционная база данных PostgreSQL и стилизация интерфейса на Bootstrap.",
        "Сквозной контроль данных: от валидации форм до ограничений целостности на уровне базы.",
      ],
      tradeoff:
        "Монолит на Django ускоряет запуск продукта, однако динамичные интерактивные сценарии требуют дополнительного клиентского кода.",
      lesson:
        "Определяйте регламент турнира в слое бизнес-логики, а инварианты фиксируйте ограничениями БД. Отправка формы должна соответствовать валидной доменной операции.",
      requestFlow:
        "Django проверяет данные матча перед сохранением в PostgreSQL. Турнирная таблица показывает влияние результата на положение команд.",
      validateNext:
        "Исправь счёт и проверь таблицу. Матч должен учитываться только один раз.",
    },
    "long-old-live": {
      problem:
        "Оздоровительный портал для пожилых людей с упражнениями для поддержания физической формы и когнитивными тренировками.",
      architecture: [
        "Интерфейс на нативном JavaScript (Vanilla), семантическом HTML и CSS/Bootstrap.",
        "Платформа Firebase в качестве облачного бэкенда.",
        "Разделение логики рендеринга, событий пользователя и сетевых вызовов.",
      ],
      tradeoff:
        "Отказ от тяжелых фреймворков гарантирует легкость сайта, но требует дисциплины в организации модулей по мере роста функционала.",
      lesson:
        "Начинайте с доступного семантического HTML, наращивая логику модулями. Правила доступа к бэкенду проверяйте отдельно от визуальных элементов.",
      requestFlow:
        "При выборе занятия JavaScript обновляет страницу. Работа с Firebase отделена от элементов управления.",
      validateNext:
        "Увеличь масштаб до 200 % и открой упражнение с клавиатуры. Проверь видимость фокуса и текста инструкций.",
    },
  },
  ja: {
    "my-portfolio": {
      problem:
        "一般的なエンジニア向けポートフォリオは設計判断が読み取れない静的パンフレットに留まりやすく、翻訳のずれやインラインスクリプトによるXSSリスクを抱えがちです。cristianarando.dev は検証可能な根拠に基づくデジタルツインを備えた5言語対応の決定論的Webシステムとして構築しました。",
      architecture: [
        "Astroで5言語の静的ページ、MDX記事、RSSフィード、/llms.txt、検索インデックスを生成します。SharpでSVGテンプレートから1200 × 630ピクセルのOpen Graph画像を作成します。",
        "CSPでインラインJavaScriptをブロックします。VercelはAccept-Languageに基づいてルートURLから各言語のページへ転送します。",
        "BM25の語彙検索とInt8量子化BGE-M3ベクトルを融合し、Cloudflare Workers AIで出典引用を検証するハイブリッドRAGデジタルツインを搭載しています。",
        "CIパイプライン（check-i18n、tsc --noEmit、オフラインrag:eval、JSDOMによるビルド後HTML/XML/CSP監査）が設計不変条件を継続的に検証します。",
      ],
      tradeoff:
        "5言語のページを生成し、JSDOMで各ページを検証するため、CIの処理時間が増えます。公開前にリンク切れ、メタデータの欠落、インラインスクリプトを検出できます。",
      lesson:
        "ポートフォリオ自体にも本番システムと同等の自動テストと境界検証を適用することで、i18n・セキュリティ・RAG精度を客観的に維持できます。",
      validateNext:
        "日本語で「Kerr」を検索し、次に全言語で検索します。各結果を開き、表示された言語と一致するか確認します。",
    },
    microstore: {
      problem:
        "最後の1点にオンライン注文が入ったとき、店頭の担当者は、その商品を目の前のお客様に販売できるか判断する必要があります。",
      architecture: [
        "React の商品カタログは、Hono の API から配達または店頭受け取りの合計金額を取得し、注文内容を WhatsApp に引き渡します。",
        "カタログ、レジ、在庫管理は同じ SQLite データベースを使い、各店舗の実在庫と引当済み数量を個別に記録します。",
        "新規注文は Server-Sent Events（SSE）で担当者に通知します。通信が途切れても、レジは同じ冪等性キーで販売処理を再送でき、二重計上を防げます。",
      ],
      tradeoff:
        "Node.js の単一プロセスと SQLite で動作するため、店舗への導入は容易です。SQLite は書き込みを一度に一つずつ処理するので、販売や店舗間移動のトランザクションは短く保つ必要があります。",
      lesson:
        "取り置きと売上を分けて記録することで、棚にある数量と、次のお客様に販売できる数量を区別できます。",
      requestFlow:
        "WhatsApp を開く前に見積もりを計算します。店舗では確保済みの在庫と販売できる在庫を分けて管理します。",
      validateNext:
        "決済後に通信を切り、同じ冪等キーで再試行します。決済と在庫の減少がそれぞれ一度だけか確認します。",
    },
    "onelink-saas": {
      problem:
        "プロフィールを1ページで共有し、国別の訪問数や定期購入を管理できるようにしました。クリックの記録が画面遷移を遅らせないことも重視しました。",
      architecture: [
        "Next.js 16 (React 19 App Router)、Server Components、およびISRを活用したTurborepoモノレポ構成。",
        "NestJSでStripeのプランや定期購入を管理し、請求書のPDFへのリンクを提供します。",
        "PostgreSQL 16（Prisma 6）のリレーショナル構造とTimescaleDBハイパーテーブルによるデュアルデータ永続化。",
        "Redis 7 Stackを用いたキャッシュアサイド設計とBullMQ非同期キューによる安全なログ集約。",
        "ダッシュボードはリンク別のクリック数と国別の訪問数を集計します。",
      ],
      tradeoff:
        "TimescaleDBは時系列の自動パーティション分割と高速集計を実現しますが、Prismaとは別にスキーマ管理が必要です。Redisキャッシュは高速配信を保証する一方、更新時の厳格なキャッシュ破棄が必須となります。",
      lesson:
        "高頻度の読み取りパスと書き込みログ集約をメッセージキューで完全に分離すること。公開プロフィールのレスポンス速度をアナリティクス処理で低下させてはなりません。",
      validateNext:
        "テストで集計処理を遅らせ、クリックの記録が完了する前にリンク先が開くか確認します。",
    },
    "kerr-spacetime-workstation": {
      problem:
        "回転ブラックホール（カー計量）周辺の一般相対性理論効果を、外部サーバーに依存せずブラウザ上で完全リアルタイム計算・物理描画するワークステーション。",
      architecture: [
        "WebGL 2.0およびThree.js r160パイプライン。GLSLシェーダーによる相対論的レイマーチングと降着円盤放射シミュレーション。",
        "幾何学単位系（G = c = 1）でリアルタイムに計算される厳密なボイヤー・リンキスト計量テンソル g_mu_nu(r, theta)。",
        "測地線方程式を解く4次ルンゲ＝クッタ法（RK4）数値積分器（ズームワール軌道、近点移動、ISCO円軌道化に対応）。",
        "リウヴィルの定理（I_obs = g^4 * I_em）を適用したノビコフ・ソーン薄型降着円盤放射モデル（ドップラー効果と重力赤方偏移）。",
        "有効ポテンシャル V_eff(r) およびシンプレクティック位相空間軌道を表示する対話型オシロスコープ。",
      ],
      tradeoff:
        "すべての数値相対論計算をGLSLシェーダーとブラウザJavaScriptで完結させることでゼロ構成の移植性を実現していますが、大規模並列スーパーコンピュータによるGRMHDコードと比較すると積分精度に限界があります。",
      lesson:
        "クレッチマンスカラー、保存エネルギーE、角運動量L_zなどの物理的不変量を、リアルタイムシミュレーションの継続的ユニットテストおよび数値安定性の指標として機能させること。",
      validateNext:
        "同じ軌道で積分の刻み幅を半分にし、エネルギーと角運動量のずれを比較します。",
    },
    "crowdsafe-physics": {
      problem:
        "歩行者動力学および避難行動シミュレーションの研究スタジオ。人体の接触力学、パニック時の群集行動、出口のボトルネック現象を再現可能にモデル化。",
      architecture: [
        "弾性力、摩擦力、心理的社会力を組み合わせたヘルビング・ファルカス・ヴィチェック（HFV）社会力モデル物理エンジン。",
        "リアルタイムなフレーム配信、テレメトリ収集、シミュレーション遠隔操作を可能にするFastAPI＋WebSocketバックエンド。",
        "壁、障害物、出口、エージェント発生領域をリアルタイムに配置・編集できるインタラクティブシナリオエディタ。",
        "乱数シード固定によるパラメータスイープと感度分析を支援するA/Bシナリオ比較エンジン。",
        "HERMES実証ベンチマークデータセットに基づくCLI検証テストスイート。",
      ],
      tradeoff:
        "微視的な社会力モデルは出口付近の閉塞アーチ形成を忠実に捉えますが、空間分割を適用しない場合、計算量は密度の2乗 O(N^2) で急激に増加します。",
      lesson:
        "シナリオ作成、数値積分、テレメトリ記録のパイプラインを疎結合に保ち、実験条件の決定性と再現性を完全に担保すること。",
      validateNext:
        "乱数シードと人数を固定し、出口の幅だけを変えて避難時間と扉付近の密度を比較します。",
    },
    fluenttube: fluenttubeByLang.ja.study,
    "reservation-microsystem": {
      problem: "2人が同じ空き枠を見ていても、予約を確定できるのは1人だけです。",
      architecture: [
        "Next.js 16 App RouterとReact 19による4ステップの顧客予約ウィザード（OAuth下書き復元、負荷分散自動割り当て、ISO/IEC 18004 SVG QRパス、.ics/Googleカレンダー出力）および役割保護された/adminポータル。",
        "Prismaのトランザクション内でwithImmediateLockがBusinessSettingsの値を変えずに更新し、SQLiteの書き込み権を取得します。その後で空き状況を再確認します。",
        "役割横断のPII漏洩を防ぐサーバー側フィルタ付きSSE（/api/events）と、node:cryptoのみで実装したRFC 8292 VAPID ES256 / RFC 8291 aes128gcmネイティブWeb Push（永続PushDeliveryアウトボックスによる24時間前・2時間前自動通知）。",
        "sessionVersion失効機能付きHMAC-SHA256 HttpOnlyセッション、Google OAuth CSRFノンス、SSRF防御、プロキシ対応レート制限、重複予約上限、および2回無断キャンセル時の自動ロック機能。",
        "650mメモリ制限・127.0.0.1:3000バインドのnode:24-alpine Docker構成と、起動時のローテーションSQLiteバックアップおよびprisma migrate deploy自動復旧。",
      ],
      tradeoff:
        "SQLiteで同時に書き込めるのは1件だけです。トランザクションを短くするとほかの予約の待ち時間を減らせます。",
      lesson:
        "同じ枠に2件を並行して申し込むテストで、成功が1件、HTTP 409のBookingConflictErrorが1件になることを確認します。SQLiteのロックエラーではテストが失敗します。",
      validateNext:
        "最後の空き枠に同時に2件のリクエストを送り、予約は1件だけ保存され、もう一方に HTTP 409 が返ることを確認します。",
    },
    "inside-link": {
      problem:
        "外部の短縮URLやリンク集サービスは、追跡スクリプトやCookie、課金制限が多く、プロジェクト紹介の一貫性も損なわれがちです。InsideLinkは独自ドメイン（links.cristianarando.dev）上で動作するセルフホスト型の短縮リンクエンジン兼公開ディレクトリとして、直接リダイレクト、コンパクトなHUBカード、プライバシー重視の分析機能を単一オーナー管理下で統合します。",
      architecture: [
        "Next.js 16とReact 19により、Drizzle ORMおよびTurso/libSQL上の公開ディレクトリ、スラッグリゾルバ、管理ワークスペースを構築。認証はBetter-AuthとGitHub OAuthによる単一オーナー専用設計です。",
        "手動の編集順制御とカーソルページネーションを備えた動的カテゴリ管理に加え、公開ディレクトリの表示形式（Grouped / Bento / Grid / List）を切り替え可能。",
        "プロジェクト固有のベクターイラストを備えた400px幅のコンパクトなモノクロHUBカード、任意有効化（opt-in）の技術・ギャラリーセクション、1:1のライブ公開プレビュー付き管理エディタを搭載。",
        "Accept-Language、デバイス、OS、国、公開スケジュール・有効期限による条件付きスマートルーティングと、scryptハッシュおよびレート制限で保護されたPIN保管庫を実装。",
        "SVG/PNG対応のQRスタジオ、動的Open Graph生成、非破壊JSONバックアップ＆復元、CookieおよびIPアドレスを保存しないプライバシー重視の分析機能を内蔵。",
      ],
      tradeoff:
        "単一オーナー認証とTurso/libSQLおよびJSONバックアップ／復元への集約により、マルチテナントの複雑さや外部SaaS依存を排除できる一方、商用マルチテナントではなく個人インフラ専用に最適化した設計となっています。CookieやIPを保存しないことでプライバシーを守れる反面、セッション横断のユニーク訪問者追跡は行いません。",
      lesson:
        "編集体験（手動カテゴリ順、opt-inセクション、1:1ライブプレビュー）を条件付きルーティングや暗号学的PIN保護、非破壊バックアップと同等の設計規律で扱うことで、メインポートフォリオから独立した保守しやすいリンク基盤を維持できます。",
      requestFlow:
        "/resume ではブラウザーの優先言語とリンクのルールを照合し、一致しない場合は標準の PDF を選びます。",
      validateNext:
        "サンプルデータで /resume に es-BO、de-DE、fr-FR を指定します。307 の転送先が順にスペイン語、ドイツ語、英語の履歴書になるか確認します。",
    },
    "explora-bolivia": {
      problem:
        "ボリビアの観光資源やおすすめルートを体系的に紹介し、探索体験を支えるWebプラットフォーム。",
      architecture: [
        "Next.jsとShadcnによる高信頼で直感的なUIコンポーネント構成。",
        "NestJSとTypeORM、PostgreSQLによる疎結合なバックエンドサービス境界設計。",
        "DockerコンテナとGitLab CIによる自動テストと再現可能な実行環境。",
      ],
      tradeoff:
        "フロントエンドとバックエンドの厳格な分離により個別の機能拡張が容易になる一方、維持すべきAPIスキーマの保守コストが発生します。",
      lesson:
        "データモデルとAPI仕様を一体で設計すること。目的地情報の保持方法、取得フロー、各層のバリデーション責務を明確にします。",
      requestFlow:
        "Next.js が観光地一覧を表示し、NestJS の API が TypeORM を使って PostgreSQL から関連情報を取得します。",
      validateNext:
        "写真のない場所と説明のない場所を用意し、一覧で見分けて開けるか確認します。",
    },
    "maxi-basquet": {
      problem:
        "国際バスケットボール大会の運営支援システム。出場チーム登録、対戦組み合わせ、試合記録、順位表の更新を一括管理。",
      architecture: [
        "DjangoとPythonを用いた堅牢なフルスタック構成。",
        "PostgreSQLによる整合性の高いリレーショナルデータ構造とBootstrapによる直感的な管理UI。",
        "フォーム入力からビジネスロジック、DB制約に至る一貫したデータバリデーション設計。",
      ],
      tradeoff:
        "Djangoフレームワークの採用により開発速度と安全性を最大化できますが、即時性の高いライブ配信機能には追加のクライアントスクリプトが必要となります。",
      lesson:
        "競技規約をアプリケーション層に明示し、不変条件はDBの制約として設定すること。すべてのデータ更新は有効なドメイン操作として完結させる必要があります。",
      requestFlow:
        "Django が試合データを検証して PostgreSQL に保存します。順位表で試合結果が大会に与える影響を確認できます。",
      validateNext:
        "スコアを訂正し、順位表で同じ試合が二重に計上されないか確認します。",
    },
    "long-old-live": {
      problem:
        "シニア層の健康維持をサポートするWebサイト。無理のない筋力運動や脳トレアクティビティをわかりやすく提供。",
      architecture: [
        "素のJavaScript（Vanilla）、セマンティックHTML、CSS/Bootstrapによる軽快なフロントエンド。",
        "Firebaseを活用した安全なバックエンド・データ管理。",
        "DOM描画、ユーザー操作、外部API呼び出しを明確に分離したクリーンなモジュール設計。",
      ],
      tradeoff:
        "フレームワークを排除することで軽量性と高い互換性を得られますが、機能拡張時には状態管理の規律を自前で維持する必要があります。",
      lesson:
        "アクセシビリティを考慮したHTMLから設計を開始し、小さなモジュールで機能を追加すること。セキュリティルールはUIとは独立して検証します。",
      requestFlow:
        "アクティビティを選ぶと JavaScript が画面を更新します。Firebase へのアクセス処理は操作部分から分離しています。",
      validateNext:
        "表示を200％に拡大し、キーボードだけで運動メニューを開きます。フォーカスと説明文が見えるか確認します。",
    },
  },
};

export function getCaseStudy(id: ProjectId, lang: Lang = "en"): CaseStudyData {
  const localized = caseStudiesByLang[lang]?.[id];
  return localized || caseStudiesByLang.en[id];
}

export const caseStudies = caseStudiesByLang.en;
