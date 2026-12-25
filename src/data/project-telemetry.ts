import type { Lang } from "../i18n/utils";
import type { ProjectId } from "./projects";

export interface TelemetryMetric {
  label: string;
  value: string;
  detail: string;
}

export interface ComparisonAxes {
  persistence: string;
  concurrency: string;
  realtime: string;
  security: string;
  footprint: string;
  coreTradeoff: string;
}

export interface ProjectTelemetry {
  metrics: readonly [
    TelemetryMetric,
    TelemetryMetric,
    TelemetryMetric,
    TelemetryMetric,
  ];
  axes: ComparisonAxes;
}

const telemetryByLang: Record<Lang, Record<ProjectId, ProjectTelemetry>> = {
  en: {
    "my-portfolio": {
      metrics: [
        {
          label: "Rendering",
          value: "Astro 7 SSG",
          detail: "5 static locales + islands",
        },
        {
          label: "AI Twin",
          value: "Hybrid RAG",
          detail: "BM25 + Int8 BGE-M3 + Workers AI",
        },
        {
          label: "Hardening",
          value: "Strict CSP",
          detail: "Zero unsafe-inline script policy",
        },
        {
          label: "Edge I/O",
          value: "CDN Router",
          detail: "Accept-Language",
        },
      ],
      axes: {
        persistence: "Static MDX + Int8 vector snapshot + sessionStorage",
        concurrency: "Stateless CDN + IP-rate-limited chat API boundary",
        realtime: "HTTP POST + AbortController client state",
        security: "CSP + URL allowlist",
        footprint: "Edge static HTML + Cloudflare Workers AI inference",
        coreTradeoff:
          "Checking the generated HTML with JSDOM adds time to CI and catches inline scripts and broken links before deployment.",
      },
    },
    microstore: {
      metrics: [
        {
          label: "Core Engine",
          value: "Hono API",
          detail: "Node.js single-process backend",
        },
        {
          label: "State Model",
          value: "SQLite WAL",
          detail: "Branch stock + holds separated",
        },
        {
          label: "Live Updates",
          value: "SSE Stream",
          detail: "Instant order feed for cashiers",
        },
        {
          label: "Reliability",
          value: "Idempotent",
          detail: "Safe register retry after drops",
        },
      ],
      axes: {
        persistence: "Shared SQLite database per branch catalog & ledger",
        concurrency: "Single-writer SQLite with short atomic transactions",
        realtime: "Server-Sent Events (SSE) order notifications",
        security: "Idempotency keys prevent double-charging retries",
        footprint: "Compact single-process Node.js self-hosted runtime",
        coreTradeoff:
          "Zero-ops local SQLite deployment sacrifices multi-node concurrent writes in favor of shop simplicity.",
      },
    },
    "onelink-saas": {
      metrics: [
        {
          label: "Architecture",
          value: "Hexagonal",
          detail: "Turborepo Next.js 16 + NestJS 12",
        },
        {
          label: "Storage",
          value: "PG16 + TSDB",
          detail: "Relational core + hypertables",
        },
        {
          label: "Cache / Queue",
          value: "Redis + BullMQ",
          detail: "Profile cache and click queue",
        },
        {
          label: "Subscriptions",
          value: "Stripe",
          detail: "Plan changes and PDF invoices",
        },
      ],
      axes: {
        persistence: "PostgreSQL 16 (Prisma 6) + TimescaleDB + Redis 7",
        concurrency: "Multi-instance NestJS + BullMQ async workers",
        realtime: "ISR Edge read path + non-blocking click beacon",
        security: "5-role RBAC hierarchy + Sentinel AI lexical inspection",
        footprint: "Distributed Docker stack (Next, Nest, PG, Redis)",
        coreTradeoff:
          "Dual PostgreSQL/TimescaleDB + Redis Stack maximizes burst scale while raising schema and cache-eviction coupling.",
      },
    },
    "kerr-spacetime-workstation": {
      metrics: [
        {
          label: "GPU Pipeline",
          value: "WebGL 2.0",
          detail: "Three.js + custom GLSL raymarching",
        },
        {
          label: "Integrator",
          value: "RK4 Geodesic",
          detail: "Timelike & null in G = c = 1",
        },
        {
          label: "Radiative",
          value: "Novikov-Thorne",
          detail: "Liouville I_obs = g^4 * I_em",
        },
        {
          label: "Diagnostics",
          value: "Invariants",
          detail: "Live E, L_z & Kretschmann scalar",
        },
      ],
      axes: {
        persistence: "Stateless browser memory (preset orbits in JS)",
        concurrency: "GLSL GPU fragments + single-thread RK4 probes",
        realtime: "60 fps shader ray-marching & oscilloscope traces",
        security: "Zero-backend static bundle (no external compute)",
        footprint: "Static GitHub Pages + GPU/browser math only",
        coreTradeoff:
          "Running general relativistic ray-marching in browser WebGL gives instant access at the cost of FP32 precision vs GRMHD clusters.",
      },
    },
    "crowdsafe-physics": {
      metrics: [
        {
          label: "Physics Core",
          value: "HFV Model",
          detail: "Social, elastic & friction forces",
        },
        {
          label: "Backend",
          value: "FastAPI + WS",
          detail: "Deterministic step orchestration",
        },
        {
          label: "Experiments",
          value: "A/B Seeding",
          detail: "Common-seed parameter sweeps",
        },
        {
          label: "Benchmark",
          value: "HERMES",
          detail: "Empirical evacuation calibration",
        },
      ],
      axes: {
        persistence: "Structured JSON scenario definitions & run exports",
        concurrency: "Async FastAPI orchestration + seeded batch runs",
        realtime: "Bi-directional WebSocket frame & telemetry stream",
        security: "Isolated research compute boundary + validated schemas",
        footprint: "Python 3 + NumPy + Uvicorn ASGI service",
        coreTradeoff:
          "Microscopic HFV agent modeling captures exit arching realistically but scales O(N^2) without spatial cells.",
      },
    },
    fluenttube: {
      metrics: [
        {
          label: "Privacy",
          value: "100% Local",
          detail: "On-device media & Whisper ASR",
        },
        {
          label: "Pipeline",
          value: "FastAPI + FFmpeg",
          detail: "16 kHz audio chunk extraction",
        },
        {
          label: "Persistence",
          value: "SQLite Jobs",
          detail: "Checkpointed resumable transcripts",
        },
        {
          label: "Frontend",
          value: "React + Query",
          detail: "Waveform review & offline state",
        },
      ],
      axes: {
        persistence: "Local SQLite DB + original media untouched on disk",
        concurrency: "Bounded sequential worker queue + checkpoints",
        realtime: "HTTP polling / TanStack Query job progress updates",
        security: "Localhost boundary; zero third-party video uploads",
        footprint: "Local desktop/station (React UI + Python ASR)",
        coreTradeoff:
          "Running Faster-Whisper locally guarantees privacy and zero cloud cost while relying on workstation CPU/GPU headroom.",
      },
    },
    "reservation-microsystem": {
      metrics: [
        {
          label: "Locking",
          value: "withImmediateLock",
          detail: "SQLite WAL atomic slot booking",
        },
        {
          label: "Notifications",
          value: "Native Push",
          detail: "RFC 8292/8291 via node:crypto",
        },
        {
          label: "Sessions",
          value: "HMAC-SHA256",
          detail: "HttpOnly + sessionVersion + SSRF",
        },
        {
          label: "Budget",
          value: "650m Alpine",
          detail: "Single-node Docker + SQLite backups",
        },
      ],
      axes: {
        persistence: "SQLite WAL via Prisma 6 + PushDelivery outbox",
        concurrency:
          "One SQLite writer and a fresh availability check before booking",
        realtime: "Role-filtered SSE (/api/events) without PII leaks",
        security: "HMAC-SHA256 cookies, OAuth CSRF nonces & 2-strike guards",
        footprint: "Single Docker container (node:24-alpine, 650m limit)",
        coreTradeoff:
          "Self-contained SQLite WAL + zero-dep Web Push avoids Redis/brokers on 1 GB VMs while capping writes to one node.",
      },
    },
    "inside-link": {
      metrics: [
        {
          label: "Storage",
          value: "Turso / libSQL",
          detail: "Drizzle ORM + JSON backup/restore",
        },
        {
          label: "Auth Scope",
          value: "Single-Owner",
          detail: "Better-Auth + GitHub OAuth",
        },
        {
          label: "Routing",
          value: "Conditional",
          detail: "Device, OS, locale, geo & TTL",
        },
        {
          label: "Analytics",
          value: "Privacy-First",
          detail: "Zero cookies, zero IP storage",
        },
      ],
      axes: {
        persistence: "Turso/libSQL via Drizzle ORM + JSON snapshots",
        concurrency: "Edge-ready libSQL reads + rate-limited link vaults",
        realtime: "Live 1:1 admin editor preview + direct redirects",
        security: "Single-owner OAuth + scrypt PIN vaults",
        footprint: "Serverless Next.js 16 + lightweight edge DB",
        coreTradeoff:
          "Eliminating cookies, IPs, and multi-tenancy protects visitor privacy at the cost of cross-session unique user tracking.",
      },
    },
    "explora-bolivia": {
      metrics: [
        {
          label: "Frontend",
          value: "Next.js",
          detail: "Shadcn UI modular catalog",
        },
        {
          label: "Backend",
          value: "NestJS API",
          detail: "Independent TypeORM boundary",
        },
        {
          label: "Database",
          value: "PostgreSQL",
          detail: "Relational destination modeling",
        },
        {
          label: "Delivery",
          value: "Docker + CI",
          detail: "Reproducible GitLab builds",
        },
      ],
      axes: {
        persistence: "PostgreSQL relational schemas via TypeORM",
        concurrency: "Stateless NestJS API containers",
        realtime: "Standard SSR / REST request-response",
        security: "Typed DTO boundaries between Next.js and NestJS",
        footprint: "Dockerized multi-service frontend/backend split",
        coreTradeoff:
          "Splitting Next.js and NestJS decouples evolution cleanly while doubling API contract and migration maintenance.",
      },
    },
    "maxi-basquet": {
      metrics: [
        {
          label: "Framework",
          value: "Django MVT",
          detail: "Modular Python web application",
        },
        {
          label: "Database",
          value: "PostgreSQL",
          detail: "Foreign-key tournament integrity",
        },
        {
          label: "UI Layer",
          value: "Bootstrap",
          detail: "Rosters, brackets & standings",
        },
        {
          label: "Rules",
          value: "DB Constraints",
          detail: "Domain invariants in app + SQL",
        },
      ],
      axes: {
        persistence: "PostgreSQL relational ORM tables",
        concurrency: "WSGI/ASGI request-bound Django transactions",
        realtime: "Server-rendered HTML forms & tables",
        security: "Django CSRF, ORM parametrization & admin auth",
        footprint: "Cohesive Django MVT app + single PostgreSQL DB",
        coreTradeoff:
          "Integrated Django admin speeds up tournament CRUD delivery while limiting rich asynchronous live interactions.",
      },
    },
    "long-old-live": {
      metrics: [
        {
          label: "Runtime",
          value: "Zero Framework",
          detail: "Vanilla JS + semantic HTML/CSS",
        },
        {
          label: "Backend",
          value: "Firebase",
          detail: "Managed cloud persistence",
        },
        {
          label: "Audience",
          value: "Accessible",
          detail: "High-legibility exercise flows",
        },
        {
          label: "UI Kit",
          value: "Bootstrap",
          detail: "Responsive low-overhead layout",
        },
      ],
      axes: {
        persistence: "Firebase cloud database & auth rules",
        concurrency: "Managed BaaS client-driven listeners",
        realtime: "Direct browser DOM event bindings",
        security: "Firebase security rules independent of client UI",
        footprint: "Minimal static HTML/CSS/JS asset bundle",
        coreTradeoff:
          "Using browser primitives without a framework yields tiny bundles, but demands manual state discipline as features grow.",
      },
    },
  },
  es: {
    "my-portfolio": {
      metrics: [
        {
          label: "Renderizado",
          value: "Astro 7 SSG",
          detail: "5 idiomas estáticos + islas",
        },
        {
          label: "Gemelo IA",
          value: "Hybrid RAG",
          detail: "BM25 + Int8 BGE-M3 + Workers AI",
        },
        {
          label: "Seguridad",
          value: "CSP Estricta",
          detail: "Cero unsafe-inline en scripts",
        },
        {
          label: "Enrutador",
          value: "Edge CDN",
          detail: "Accept-Language",
        },
      ],
      axes: {
        persistence: "MDX estático + snapshot Int8 + sessionStorage",
        concurrency: "CDN sin estado + API con límite de tasa por IP",
        realtime: "HTTP POST + estado reactivo con AbortController",
        security: "CSP y lista de URL permitidas",
        footprint: "HTML estático en Edge + inferencia Cloudflare Workers AI",
        coreTradeoff:
          "Revisar el HTML con JSDOM alarga la integración continua y permite detectar scripts en línea y enlaces rotos antes de publicar.",
      },
    },
    microstore: {
      metrics: [
        {
          label: "Motor Core",
          value: "Hono API",
          detail: "Backend Node.js monoproceso",
        },
        {
          label: "Estado",
          value: "SQLite WAL",
          detail: "Stock físico vs. reservas aparte",
        },
        {
          label: "Tiempo Real",
          value: "Flujo SSE",
          detail: "Avisos instantáneos a caja",
        },
        {
          label: "Fiabilidad",
          value: "Idempotente",
          detail: "Reintento seguro tras cortes",
        },
      ],
      axes: {
        persistence: "SQLite compartida por catálogo, caja y sucursales",
        concurrency: "Escritor único SQLite con transacciones breves",
        realtime: "Server-Sent Events (SSE) para pedidos entrantes",
        security: "Claves de idempotencia ante reintentos de cobro",
        footprint: "Proceso único ligero autoalojado en Node.js",
        coreTradeoff:
          "SQLite local simplifica el despliegue comercial sin operaciones complejas, sacrificando escritura concurrente multinodo.",
      },
    },
    "onelink-saas": {
      metrics: [
        {
          label: "Arquitectura",
          value: "Hexagonal",
          detail: "Turborepo Next.js 16 + NestJS 12",
        },
        {
          label: "Persistencia",
          value: "PG16 + TSDB",
          detail: "Relacional + hypertables",
        },
        {
          label: "Caché / Cola",
          value: "Redis + BullMQ",
          detail: "Caché de perfiles y cola de clics",
        },
        {
          label: "Suscripciones",
          value: "Stripe",
          detail: "Cambios de plan y facturas en PDF",
        },
      ],
      axes: {
        persistence: "PostgreSQL 16 (Prisma 6) + TimescaleDB + Redis 7",
        concurrency: "NestJS multi-instancia + colas asíncronas BullMQ",
        realtime: "Lectura ISR en Edge + beacon asíncrono de clics",
        security: "Jerarquía RBAC (5 roles) + análisis léxico Sentinel AI",
        footprint: "Stack Docker distribuido (Next, Nest, PG, Redis)",
        coreTradeoff:
          "Separar TimescaleDB + Redis Stack maximiza la escala de ráfagas, exigiendo invalidación estricta y migraciones duales.",
      },
    },
    "kerr-spacetime-workstation": {
      metrics: [
        {
          label: "Pipeline GPU",
          value: "WebGL 2.0",
          detail: "Three.js + raymarching GLSL",
        },
        {
          label: "Integrador",
          value: "RK4 Geodésico",
          detail: "G = c = 1 temporal y nulo",
        },
        {
          label: "Radiación",
          value: "Novikov-Thorne",
          detail: "Liouville I_obs = g^4 * I_em",
        },
        {
          label: "Diagnóstico",
          value: "Invariantes",
          detail: "E, L_z y escalar de Kretschmann",
        },
      ],
      axes: {
        persistence: "Memoria efímera del navegador (órbitas predefinidas)",
        concurrency: "Fragmentos GPU GLSL + integrador RK4 en cliente",
        realtime: "Ray-marching a 60 fps + osciloscopios de fase",
        security: "Bundle estático sin backend (cero cálculo externo)",
        footprint: "GitHub Pages estático + aceleración WebGL",
        coreTradeoff:
          "Calcular relatividad numérica en WebGL da portabilidad total sin servidores a costa de precisión frente a clústeres GRMHD.",
      },
    },
    "crowdsafe-physics": {
      metrics: [
        {
          label: "Motor Físico",
          value: "Modelo HFV",
          detail: "Fuerzas sociales y de fricción",
        },
        {
          label: "Backend",
          value: "FastAPI + WS",
          detail: "Orquestación determinista",
        },
        {
          label: "Experimentos",
          value: "Semillas A/B",
          detail: "Barrido reproducible de parámetros",
        },
        {
          label: "Validación",
          value: "HERMES",
          detail: "Calibración empírica en CLI",
        },
      ],
      axes: {
        persistence: "Definiciones JSON de escenarios y exportaciones",
        concurrency: "FastAPI asíncrono + lotes deterministas",
        realtime: "Streaming bidireccional WebSocket de frames",
        security: "Frontera aislada de cómputo + validación de esquemas",
        footprint: "Servicio Python 3 + NumPy + Uvicorn ASGI",
        coreTradeoff:
          "Modelar fuerzas microscópicas captura arcos de pánico en salidas con realismo, pero escala O(N^2) sin celdas espaciales.",
      },
    },
    fluenttube: {
      metrics: [
        {
          label: "Privacidad",
          value: "100% Local",
          detail: "Audio y Whisper en el equipo",
        },
        {
          label: "Pipeline",
          value: "FastAPI + FFmpeg",
          detail: "Extracción PCM a 16 kHz",
        },
        {
          label: "Persistencia",
          value: "SQLite Jobs",
          detail: "Checkpoints reanudables",
        },
        {
          label: "Interfaz",
          value: "React + Query",
          detail: "Onda de audio y estado offline",
        },
      ],
      axes: {
        persistence: "SQLite local + archivos originales intactos en disco",
        concurrency: "Cola secuencial acotada con reanudación por hitos",
        realtime: "Sondeo con TanStack Query sobre el avance de tareas",
        security: "Ejecución en localhost; cero subidas a terceros",
        footprint: "Estación local (React + Python ASR)",
        coreTradeoff:
          "Ejecutar Faster-Whisper localmente protege la privacidad sin costes cloud, dependiendo de la CPU/GPU disponible en el equipo.",
      },
    },
    "reservation-microsystem": {
      metrics: [
        {
          label: "Concurrencia",
          value: "withImmediateLock",
          detail: "Bloqueo atómico en SQLite WAL",
        },
        {
          label: "Notificaciones",
          value: "Push Nativo",
          detail: "RFC 8292/8291 sobre node:crypto",
        },
        {
          label: "Sesiones",
          value: "HMAC-SHA256",
          detail: "HttpOnly + sessionVersion + SSRF",
        },
        {
          label: "Consumo",
          value: "650m Alpine",
          detail: "Docker único + copias rotativas",
        },
      ],
      axes: {
        persistence: "SQLite WAL con Prisma 6 + bandeja PushDelivery",
        concurrency:
          "Un escritor en SQLite y una nueva comprobación antes de reservar",
        realtime: "SSE filtrado por rol (/api/events) sin fuga de PII",
        security: "Cookies HMAC-SHA256, nonces OAuth y guardia 2-strikes",
        footprint: "Contenedor Docker único (node:24-alpine, 650m)",
        coreTradeoff:
          "SQLite WAL + Web Push nativo elimina brókers externos en VMs de 1 GB RAM, limitando escrituras a un único nodo.",
      },
    },
    "inside-link": {
      metrics: [
        {
          label: "Base Datos",
          value: "Turso / libSQL",
          detail: "Drizzle ORM + respaldo JSON",
        },
        {
          label: "Acceso",
          value: "Single-Owner",
          detail: "Better-Auth + GitHub OAuth",
        },
        {
          label: "Ruteo",
          value: "Condicional",
          detail: "Idioma, dispositivo, OS y fecha",
        },
        {
          label: "Analítica",
          value: "Privacy-First",
          detail: "Cero cookies y cero rastreo IP",
        },
      ],
      axes: {
        persistence: "Turso/libSQL con Drizzle ORM + snapshots JSON",
        concurrency: "Lecturas edge distribuidas + rate limit en bóvedas",
        realtime: "Vista previa 1:1 en vivo + redirección directa",
        security: "OAuth de propietario único + bóvedas PIN con scrypt",
        footprint: "Next.js 16 serverless + base libSQL ligera",
        coreTradeoff:
          "Omitir cookies e IPs garantiza privacidad absoluta a cambio de no correlacionar visitantes únicos entre sesiones.",
      },
    },
    "explora-bolivia": {
      metrics: [
        {
          label: "Frontend",
          value: "Next.js",
          detail: "Catálogo modular con Shadcn",
        },
        {
          label: "Backend",
          value: "NestJS API",
          detail: "Límite desacoplado TypeORM",
        },
        {
          label: "Base Datos",
          value: "PostgreSQL",
          detail: "Esquema relacional de rutas",
        },
        {
          label: "Entrega",
          value: "Docker + CI",
          detail: "Entornos reproducibles GitLab",
        },
      ],
      axes: {
        persistence: "Esquemas relacionales PostgreSQL vía TypeORM",
        concurrency: "Contenedores NestJS sin estado",
        realtime: "Renderizado SSR y contratos REST estándar",
        security: "Validación tipada entre Next.js y NestJS",
        footprint: "Despliegue Docker desacoplado frontend/backend",
        coreTradeoff:
          "Separar frontend y backend facilita escalar capas independientemente a costa de mantener contratos y migraciones dobles.",
      },
    },
    "maxi-basquet": {
      metrics: [
        {
          label: "Framework",
          value: "Django MVT",
          detail: "Monolito estructurado Python",
        },
        {
          label: "Base Datos",
          value: "PostgreSQL",
          detail: "Integridad referencial de torneo",
        },
        {
          label: "Interfaz",
          value: "Bootstrap",
          detail: "Cruces, planteles y tablas",
        },
        {
          label: "Invariantes",
          value: "Reglas SQL",
          detail: "Validación en app + constraints",
        },
      ],
      axes: {
        persistence: "Tablas relacionales en PostgreSQL ORM",
        concurrency: "Transacciones WSGI/ASGI acotadas por petición",
        realtime: "Vistas y formularios renderizados en servidor",
        security: "Protección CSRF, ORM parametrizado y auth Django",
        footprint: "Monolito Django compacto + instancia PostgreSQL",
        coreTradeoff:
          "Django integrado acelera la administración del torneo, aunque exige JavaScript adicional para interacciones en vivo.",
      },
    },
    "long-old-live": {
      metrics: [
        {
          label: "Ejecución",
          value: "Cero Frameworks",
          detail: "Vanilla JS + HTML/CSS nativo",
        },
        {
          label: "Backend",
          value: "Firebase",
          detail: "Persistencia cloud gestionada",
        },
        {
          label: "Enfoque",
          value: "Accesibilidad",
          detail: "Rutinas claras para mayores",
        },
        {
          label: "Estilos",
          value: "Bootstrap",
          detail: "Diseño ligero y adaptable",
        },
      ],
      axes: {
        persistence: "Base en la nube y reglas de Firebase",
        concurrency: "Listeners gestionados por plataforma BaaS",
        realtime: "Eventos directos sobre el DOM del navegador",
        security: "Reglas de seguridad Firebase externas a la UI",
        footprint: "Paquete estático mínimo HTML/CSS/JS",
        coreTradeoff:
          "Usar primitivas nativas mantiene el peso al mínimo pero exige disciplina modular manual conforme crece la app.",
      },
    },
  },
  de: {
    "my-portfolio": {
      metrics: [
        {
          label: "Rendering",
          value: "Astro 7 SSG",
          detail: "5 statische Sprachen + Islands",
        },
        {
          label: "Digital Twin",
          value: "Hybrid RAG",
          detail: "BM25 + Int8 BGE-M3 + Workers AI",
        },
        {
          label: "Sicherheit",
          value: "Strenge CSP",
          detail: "Kein unsafe-inline in Skripten",
        },
        {
          label: "Routing",
          value: "Edge CDN",
          detail: "Accept-Language",
        },
      ],
      axes: {
        persistence: "Statisches MDX + Int8-Vektor-Snapshot + sessionStorage",
        concurrency: "Zustandsloses CDN + IP-Rate-Limit an der Chat-API",
        realtime: "HTTP POST + reaktiver Zustand mit AbortController",
        security: "CSP und URL-Freigabeliste",
        footprint: "Statisches Edge-HTML + Cloudflare Workers AI",
        coreTradeoff:
          "Die HTML-Prüfung mit JSDOM verlängert die CI-Laufzeit und erkennt Inline-Skripte und defekte Links vor der Veröffentlichung.",
      },
    },
    microstore: {
      metrics: [
        {
          label: "Core Engine",
          value: "Hono API",
          detail: "Node.js-Single-Process-Backend",
        },
        {
          label: "Statusmodell",
          value: "SQLite WAL",
          detail: "Bestand und Reservierung getrennt",
        },
        {
          label: "Echtzeit",
          value: "SSE Stream",
          detail: "Sofortige Bestellmeldung",
        },
        {
          label: "Zuverlässigkeit",
          value: "Idempotent",
          detail: "Sichere Wiederholung an Kasse",
        },
      ],
      axes: {
        persistence: "Gemeinsame SQLite-DB pro Katalog, Kasse und Filiale",
        concurrency: "Single-Writer SQLite mit kurzen Transaktionen",
        realtime: "Server-Sent Events (SSE) für Bestellungen",
        security: "Idempotenzschlüssel verhindern Doppelbuchungen",
        footprint: "Kompakter Node.js-Prozess im Selbstbetrieb",
        coreTradeoff:
          "Lokales SQLite hält den Ladenbetrieb wartungsarm, verzichtet aber auf Multi-Node-Schreibparallelität.",
      },
    },
    "onelink-saas": {
      metrics: [
        {
          label: "Architektur",
          value: "Hexagonal",
          detail: "Turborepo Next.js 16 + NestJS 12",
        },
        {
          label: "Speicher",
          value: "PG16 + TSDB",
          detail: "Relationaler Kern + Hypertables",
        },
        {
          label: "Cache / Queue",
          value: "Redis + BullMQ",
          detail: "Profilcache und Klickwarteschlange",
        },
        {
          label: "Abos",
          value: "Stripe",
          detail: "Tarifwechsel und PDF-Rechnungen",
        },
      ],
      axes: {
        persistence: "PostgreSQL 16 (Prisma 6) + TimescaleDB + Redis 7",
        concurrency: "Multi-Instanz-NestJS + asynchrone BullMQ-Worker",
        realtime: "ISR-Edge-Abruf + nicht-blockierender Klick-Beacon",
        security: "5-stufiges RBAC + lexikalische Sentinel-AI-Prüfung",
        footprint: "Verteilter Docker-Stack (Next, Nest, PG, Redis)",
        coreTradeoff:
          "TimescaleDB + Redis Stack maximiert Burst-Skalierung bei höherer Schema- und Cache-Invalidierungskopplung.",
      },
    },
    "kerr-spacetime-workstation": {
      metrics: [
        {
          label: "GPU-Pipeline",
          value: "WebGL 2.0",
          detail: "Three.js + GLSL Ray-Marching",
        },
        {
          label: "Integrator",
          value: "RK4 Geodäten",
          detail: "G = c = 1 im Browser",
        },
        {
          label: "Strahlung",
          value: "Novikov-Thorne",
          detail: "Liouville I_obs = g^4 * I_em",
        },
        {
          label: "Diagnose",
          value: "Invarianten",
          detail: "E, L_z & Kretschmann-Skalar",
        },
      ],
      axes: {
        persistence: "Flüchtiger Browser-Speicher ohne Server",
        concurrency: "GPU-Fragment-Shader + Client-RK4-Probes",
        realtime: "60-fps-Ray-Marching & Phasenraum-Oszilloskop",
        security: "Rein statisches Bundle ohne Backend",
        footprint: "Statisches GitHub Pages + GPU/WebGL-Berechnung",
        coreTradeoff:
          "Relativistik im Browser-WebGL maximiert Zugänglichkeit zulasten der Präzision gegenüber GRMHD-Clustern.",
      },
    },
    "crowdsafe-physics": {
      metrics: [
        {
          label: "Physik-Kern",
          value: "HFV-Modell",
          detail: "Sozial-, Elastizitäts- & Reibungskraft",
        },
        {
          label: "Backend",
          value: "FastAPI + WS",
          detail: "Deterministische Steuerung",
        },
        {
          label: "Experimente",
          value: "A/B-Seeds",
          detail: "Reproduzierbare Parametersweeps",
        },
        {
          label: "Benchmark",
          value: "HERMES",
          detail: "Empirische CLI-Validierung",
        },
      ],
      axes: {
        persistence: "Strukturierte JSON-Szenarien und Exportdateien",
        concurrency: "Asynchrones FastAPI + Seeded-Batchläufe",
        realtime: "Bidirektionaler WebSocket-Frame-Stream",
        security: "Isolierte Simulationsgrenze + Schema-Prüfung",
        footprint: "Python 3 + NumPy + Uvicorn ASGI",
        coreTradeoff:
          "Mikroskopische Partikelmodelle bilden Ausgänge realistisch ab, skalieren aber ohne Raumgitter O(N^2).",
      },
    },
    fluenttube: {
      metrics: [
        {
          label: "Privatsphäre",
          value: "100% Lokal",
          detail: "Medien & Whisper auf dem Gerät",
        },
        {
          label: "Pipeline",
          value: "FastAPI + FFmpeg",
          detail: "16-kHz-Audio-Extraktion",
        },
        {
          label: "Persistenz",
          value: "SQLite Jobs",
          detail: "Fortsetzbare Transkription",
        },
        {
          label: "Frontend",
          value: "React + Query",
          detail: "Wellenform-UI & Offline-Status",
        },
      ],
      axes: {
        persistence: "Lokale SQLite-DB + unveränderte Originalmedien",
        concurrency: "Begrenzte sequentielle Queue + Checkpoints",
        realtime: "TanStack Query Job-Fortschritt",
        security: "Lokale Grenzen ohne externe Video-Uploads",
        footprint: "Lokale Workstation (React UI + Python ASR)",
        coreTradeoff:
          "Lokales Faster-Whisper garantiert Datenschutz ohne Cloudkosten, hängt jedoch von lokaler CPU/GPU ab.",
      },
    },
    "reservation-microsystem": {
      metrics: [
        {
          label: "Sperren",
          value: "withImmediateLock",
          detail: "Atomare SQLite-WAL-Buchung",
        },
        {
          label: "Push-Dienst",
          value: "Natives Push",
          detail: "RFC 8292/8291 via node:crypto",
        },
        {
          label: "Sitzungen",
          value: "HMAC-SHA256",
          detail: "HttpOnly + sessionVersion + SSRF",
        },
        {
          label: "Ressourcen",
          value: "650m Alpine",
          detail: "Single-Node-Docker + Backups",
        },
      ],
      axes: {
        persistence: "SQLite WAL über Prisma 6 + PushDelivery-Outbox",
        concurrency: "Ein SQLite-Schreibzugriff mit erneuter Terminprüfung",
        realtime: "Rollengefiltertes SSE (/api/events) ohne PII-Leak",
        security: "HMAC-SHA256-Cookies, OAuth-CSRF & 2-Strike-Schutz",
        footprint: "Einzelner Docker-Container (node:24-alpine, 650m)",
        coreTradeoff:
          "Eigenständiges SQLite WAL + natives Web Push spart Broker auf 1-GB-VMs, begrenzt aber auf einen Schreibknoten.",
      },
    },
    "inside-link": {
      metrics: [
        {
          label: "Speicher",
          value: "Turso / libSQL",
          detail: "Drizzle ORM + JSON-Backup",
        },
        {
          label: "Zugriff",
          value: "Single-Owner",
          detail: "Better-Auth + GitHub OAuth",
        },
        {
          label: "Routing",
          value: "Bedingt",
          detail: "Sprache, Gerät, OS, Land & TTL",
        },
        {
          label: "Analytik",
          value: "Privacy-First",
          detail: "Keine Cookies, keine IP-Speicherung",
        },
      ],
      axes: {
        persistence: "Turso/libSQL via Drizzle ORM + JSON-Snapshots",
        concurrency: "Edge-Lesezugriffe + Rate-Limit für Tresore",
        realtime: "1:1-Live-Vorschau im Admin + direkte Redirects",
        security: "Single-Owner-OAuth + scrypt-PIN-Tresore",
        footprint: "Serverless Next.js 16 + schlanke Edge-DB",
        coreTradeoff:
          "Der Verzicht auf Cookies und IPs schützt Privatsphäre, schließt aber sitzungsübergreifendes Tracking aus.",
      },
    },
    "explora-bolivia": {
      metrics: [
        {
          label: "Frontend",
          value: "Next.js",
          detail: "Modulare Shadcn-Oberfläche",
        },
        {
          label: "Backend",
          value: "NestJS API",
          detail: "Getrennte TypeORM-Grenze",
        },
        {
          label: "Datenbank",
          value: "PostgreSQL",
          detail: "Relationale Zielmodellierung",
        },
        {
          label: "Auslieferung",
          value: "Docker + CI",
          detail: "Reproduzierbare GitLab-Builds",
        },
      ],
      axes: {
        persistence: "Relationale PostgreSQL-Schemas via TypeORM",
        concurrency: "Zustandslose NestJS-Container",
        realtime: "Standard-SSR und REST-Anfragen",
        security: "Typisierte DTO-Grenzen zwischen UI und API",
        footprint: "Getrennte Frontend-/Backend-Container",
        coreTradeoff:
          "Die strikte Trennung erleichtert unabhängige Entwicklung, verdoppelt jedoch Pflege von Verträgen und Migrationen.",
      },
    },
    "maxi-basquet": {
      metrics: [
        {
          label: "Framework",
          value: "Django MVT",
          detail: "Strukturierter Python-Monolith",
        },
        {
          label: "Datenbank",
          value: "PostgreSQL",
          detail: "Relationale Turnierintegrität",
        },
        {
          label: "UI-Schicht",
          value: "Bootstrap",
          detail: "Kader, Spielpläne & Tabellen",
        },
        {
          label: "Regeln",
          value: "DB-Constraints",
          detail: "Domänenregeln in App + SQL",
        },
      ],
      axes: {
        persistence: "Relationale PostgreSQL-Tabellen via Django ORM",
        concurrency: "Anfragegebundene WSGI/ASGI-Transaktionen",
        realtime: "Serverseitig gerenderte Formulare & Tabellen",
        security: "Django-CSRF, parametrisiertes ORM & Rollen",
        footprint: "Kompakter Django-Monolith + PostgreSQL",
        coreTradeoff:
          "Integriertes Django-Admin beschleunigt CRUD-Funktionen, benötigt aber Zusatzskripte für Live-Updates.",
      },
    },
    "long-old-live": {
      metrics: [
        {
          label: "Laufzeit",
          value: "Kein Framework",
          detail: "Vanilla JS + semantisches HTML",
        },
        {
          label: "Backend",
          value: "Firebase",
          detail: "Verwaltete Cloud-Persistenz",
        },
        {
          label: "Fokus",
          value: "Zugänglich",
          detail: "Klare Übungen für Senioren",
        },
        {
          label: "Layout",
          value: "Bootstrap",
          detail: "Leichtes responsives Grid",
        },
      ],
      axes: {
        persistence: "Firebase-Cloud-Datenbank & Sicherheitsregeln",
        concurrency: "Verwaltete BaaS-Client-Listener",
        realtime: "Direkte DOM-Ereignisbindung im Browser",
        security: "Unabhängige Firebase-Zugriffsregeln",
        footprint: "Minimaler statischer HTML/CSS/JS-Bundle",
        coreTradeoff:
          "Verzicht auf Frameworks minimiert Ladezeiten, erfordert bei Wachstum aber strikte manuelle Moduldisziplin.",
      },
    },
  },
  ru: {
    "my-portfolio": {
      metrics: [
        {
          label: "Рендеринг",
          value: "Astro 7 SSG",
          detail: "5 статических локалей + острова",
        },
        {
          label: "ИИ-двойник",
          value: "Hybrid RAG",
          detail: "BM25 + Int8 BGE-M3 + Workers AI",
        },
        {
          label: "Защита",
          value: "Строгая CSP",
          detail: "Нулевой unsafe-inline в скриптах",
        },
        {
          label: "Маршрутизация",
          value: "Edge CDN",
          detail: "Accept-Language",
        },
      ],
      axes: {
        persistence: "Статический MDX + Int8-векторы + sessionStorage",
        concurrency: "Stateless CDN + IP rate-limit на эндпоинте чата",
        realtime: "HTTP POST + AbortController на клиенте",
        security: "CSP и список разрешённых URL",
        footprint: "Статический HTML на Edge + Cloudflare Workers AI",
        coreTradeoff:
          "Проверка HTML с помощью JSDOM увеличивает время сборки в CI и выявляет встроенные скрипты и неработающие ссылки до публикации.",
      },
    },
    microstore: {
      metrics: [
        {
          label: "Движок",
          value: "Hono API",
          detail: "Однопроцессный Node.js-бэкенд",
        },
        {
          label: "Состояние",
          value: "SQLite WAL",
          detail: "Остатки и резервы разделены",
        },
        {
          label: "Поток",
          value: "SSE Стрим",
          detail: "Мгновенные заказы на кассу",
        },
        {
          label: "Надёжность",
          value: "Идемпотентность",
          detail: "Безопасный повтор при обрыве",
        },
      ],
      axes: {
        persistence: "Общая SQLite для каталога, кассы и филиалов",
        concurrency: "Один писатель SQLite с короткими транзакциями",
        realtime: "Server-Sent Events (SSE) для оповещений",
        security: "Ключи идемпотентности исключают двойное списание",
        footprint: "Компактный self-hosted процесс Node.js",
        coreTradeoff:
          "Локальная SQLite упрощает запуск в магазинах без DevOps ценой одноузловой записи.",
      },
    },
    "onelink-saas": {
      metrics: [
        {
          label: "Архитектура",
          value: "Гексагональная",
          detail: "Turborepo Next.js 16 + NestJS 12",
        },
        {
          label: "Хранение",
          value: "PG16 + TSDB",
          detail: "Реляционное ядро + гипертаблицы",
        },
        {
          label: "Кэш / Очереди",
          value: "Redis + BullMQ",
          detail: "Кеш профилей и очередь кликов",
        },
        {
          label: "Подписки",
          value: "Stripe",
          detail: "Смена тарифа и счета в PDF",
        },
      ],
      axes: {
        persistence: "PostgreSQL 16 (Prisma 6) + TimescaleDB + Redis 7",
        concurrency: "Кластер NestJS + асинхронные воркеры BullMQ",
        realtime: "Edge ISR чтение + неблокирующий beacon кликов",
        security: "Иерархия RBAC (5 ролей) + сканер Sentinel AI",
        footprint: "Распределённый Docker-стек (Next, Nest, PG, Redis)",
        coreTradeoff:
          "Связка TimescaleDB + Redis выдерживает пики трафика, но усложняет инвалидацию кэша и миграции.",
      },
    },
    "kerr-spacetime-workstation": {
      metrics: [
        {
          label: "GPU-конвейер",
          value: "WebGL 2.0",
          detail: "Three.js + шейдеры GLSL",
        },
        {
          label: "Интегратор",
          value: "RK4 Геодезика",
          detail: "Расчёты в G = c = 1 на клиенте",
        },
        {
          label: "Излучение",
          value: "Новиков-Торн",
          detail: "Теорема Лиувилля I_obs = g^4 * I_em",
        },
        {
          label: "Диагностика",
          value: "Инварианты",
          detail: "Контроль E, L_z и Кречмана",
        },
      ],
      axes: {
        persistence: "Память браузера без серверного хранилища",
        concurrency: "Шейдеры GPU + однопоточный интегратор RK4",
        realtime: "Трассировка 60 fps + осциллограф фаз",
        security: "Полностью статический клиентский бандл",
        footprint: "GitHub Pages + расчёты на GPU/браузере",
        coreTradeoff:
          "Вычисления ОТО прямо в WebGL дают нулевые серверные требования за счёт точности FP32 против кластеров GRMHD.",
      },
    },
    "crowdsafe-physics": {
      metrics: [
        {
          label: "Физика",
          value: "Модель HFV",
          detail: "Социальные и контактные силы",
        },
        {
          label: "Сервер",
          value: "FastAPI + WS",
          detail: "Детерминированный цикл шагов",
        },
        {
          label: "Эксперименты",
          value: "A/B Сиды",
          detail: "Воспроизводимый перебор параметров",
        },
        {
          label: "Бенчмарк",
          value: "HERMES",
          detail: "Эмпирическая сверка через CLI",
        },
      ],
      axes: {
        persistence: "JSON-сценарии и экспорт прогонов симуляции",
        concurrency: "Асинхронный FastAPI + воспроизводимые батчи",
        realtime: "Поток кадров и метрик через WebSocket",
        security: "Изолированный расчётный контур + валидация схем",
        footprint: "Python 3 + NumPy + Uvicorn ASGI",
        coreTradeoff:
          "Микроскопическая модель HFV точно передаёт давку на выходах, но без сетки масштабируется как O(N^2).",
      },
    },
    fluenttube: {
      metrics: [
        {
          label: "Приватность",
          value: "100% Локально",
          detail: "Медиа и Whisper на устройстве",
        },
        {
          label: "Пайплайн",
          value: "FastAPI + FFmpeg",
          detail: "Аудиочанки 16 кГц",
        },
        {
          label: "Хранение",
          value: "SQLite Jobs",
          detail: "Чекпоинты для возобновления",
        },
        {
          label: "Клиент",
          value: "React + Query",
          detail: "Разбор волновой формы оффлайн",
        },
      ],
      axes: {
        persistence: "Локальная SQLite + нетронутые медиафайлы",
        concurrency: "Ограниченная последовательная очередь с чекпоинтами",
        realtime: "Опрос прогресса задач через TanStack Query",
        security: "Граница localhost без отправки видео в облако",
        footprint: "Локальная станция (React + Python ASR)",
        coreTradeoff:
          "Локальный Faster-Whisper полностью убирает облачные расходы и утечки данных, но зависит от CPU/GPU машины.",
      },
    },
    "reservation-microsystem": {
      metrics: [
        {
          label: "Блокировки",
          value: "withImmediateLock",
          detail: "Атомарная бронь в SQLite WAL",
        },
        {
          label: "Уведомления",
          value: "Нативный Push",
          detail: "RFC 8292/8291 на node:crypto",
        },
        {
          label: "Сессии",
          value: "HMAC-SHA256",
          detail: "HttpOnly + sessionVersion + SSRF",
        },
        {
          label: "Ресурсы",
          value: "650m Alpine",
          detail: "Один Docker-узел + бэкапы",
        },
      ],
      axes: {
        persistence: "SQLite WAL через Prisma 6 + очередь PushDelivery",
        concurrency: "Один писатель SQLite и повторная проверка времени",
        realtime: "SSE с фильтрацией ролей (/api/events) без утечки PII",
        security: "HMAC-SHA256 куки, OAuth CSRF и блокировка после 2 неявок",
        footprint: "Один Docker-контейнер (node:24-alpine, 650m)",
        coreTradeoff:
          "Автономный SQLite WAL + нативный Web Push обходится без брокеров на 1 ГБ ВМ, но ограничен одним узлом записи.",
      },
    },
    "inside-link": {
      metrics: [
        {
          label: "Хранение",
          value: "Turso / libSQL",
          detail: "Drizzle ORM + JSON-бэкапы",
        },
        {
          label: "Доступ",
          value: "Single-Owner",
          detail: "Better-Auth + GitHub OAuth",
        },
        {
          label: "Роутинг",
          value: "Условный",
          detail: "Язык, ОС, устройство, гео, TTL",
        },
        {
          label: "Аналитика",
          value: "Privacy-First",
          detail: "Без cookie и сохранения IP",
        },
      ],
      axes: {
        persistence: "Turso/libSQL с Drizzle ORM + снапшоты JSON",
        concurrency: "Edge-чтение + rate limit для PIN-хранилищ",
        realtime: "Предпросмотр 1:1 в админке + мгновенный редирект",
        security: "Однопользовательский OAuth + scrypt PIN-сейфы",
        footprint: "Serverless Next.js 16 + лёгкая edge-БД",
        coreTradeoff:
          "Отказ от cookies и IP гарантирует приватность посетителей вместо мезсессионного трекинга уникальных юзеров.",
      },
    },
    "explora-bolivia": {
      metrics: [
        {
          label: "Фронтенд",
          value: "Next.js",
          detail: "Модульный каталог на Shadcn",
        },
        {
          label: "Бэкенд",
          value: "NestJS API",
          detail: "Выделенный слой TypeORM",
        },
        {
          label: "База данных",
          value: "PostgreSQL",
          detail: "Реляционная модель локаций",
        },
        {
          label: "Доставка",
          value: "Docker + CI",
          detail: "Воспроизводимые сборки GitLab",
        },
      ],
      axes: {
        persistence: "Реляционные схемы PostgreSQL через TypeORM",
        concurrency: "Stateless контейнеры NestJS",
        realtime: "Стандартный SSR и REST запрос-ответ",
        security: "Типизированные DTO между Next.js и NestJS",
        footprint: "Контейнеризованная связка frontend/backend",
        coreTradeoff:
          "Разделение фронтенда и бэкенда упрощает независимое развитие, но требует синхронной поддержки API и миграций.",
      },
    },
    "maxi-basquet": {
      metrics: [
        {
          label: "Фреймворк",
          value: "Django MVT",
          detail: "Структурированный Python-монолит",
        },
        {
          label: "База данных",
          value: "PostgreSQL",
          detail: "Целостность турнирных таблиц",
        },
        {
          label: "UI-слой",
          value: "Bootstrap",
          detail: "Сетки, составы и расписания",
        },
        {
          label: "Инварианты",
          value: "Ограничения БД",
          detail: "Правила регламента в коде и SQL",
        },
      ],
      axes: {
        persistence: "Реляционные таблицы PostgreSQL через Django ORM",
        concurrency: "Транзакции в рамках HTTP-запросов WSGI/ASGI",
        realtime: "Серверный рендеринг форм и таблиц",
        security: "CSRF Django, параметризованный ORM и админка",
        footprint: "Цельный монолит Django + единая PostgreSQL",
        coreTradeoff:
          "Монолит Django ускоряет создание админки турнира, но требует отдельного JS при переходе к live-обновлениям.",
      },
    },
    "long-old-live": {
      metrics: [
        {
          label: "Среда",
          value: "Без фреймворков",
          detail: "Vanilla JS + семантичный HTML/CSS",
        },
        {
          label: "Бэкенд",
          value: "Firebase",
          detail: "Управляемое облачное хранилище",
        },
        {
          label: "Фокус",
          value: "Доступность",
          detail: "Понятные упражнения для пожилых",
        },
        {
          label: "Сетка",
          value: "Bootstrap",
          detail: "Лёгкая адаптивная вёрстка",
        },
      ],
      axes: {
        persistence: "Облачная БД Firebase и правила доступа",
        concurrency: "Управляемые BaaS-подписки на клиенте",
        realtime: "Прямые обработчики DOM в браузере",
        security: "Правила безопасности Firebase независимо от UI",
        footprint: "Минимальный набор статики HTML/CSS/JS",
        coreTradeoff:
          "Отсутствие фреймворка даёт минимальный вес страниц, но требует ручной дисциплины модулей при росте кода.",
      },
    },
  },
  ja: {
    "my-portfolio": {
      metrics: [
        {
          label: "描画方式",
          value: "Astro 7 SSG",
          detail: "5言語静的ビルド + Islands",
        },
        {
          label: "AI ツイン",
          value: "Hybrid RAG",
          detail: "BM25 + Int8 BGE-M3 + Workers AI",
        },
        {
          label: "セキュリティ",
          value: "厳格な CSP",
          detail: "インラインJavaScriptをブロック",
        },
        {
          label: "ルーティング",
          value: "Edge CDN",
          detail: "Accept-Language",
        },
      ],
      axes: {
        persistence: "静的MDX + Int8ベクトル + sessionStorage",
        concurrency: "ステートレスCDN + IPレート制限付きAPI境界",
        realtime: "HTTP POST + AbortController制御クライアント状態",
        security: "CSPとURL許可リスト",
        footprint: "Edge静的HTML + Cloudflare Workers AI推論",
        coreTradeoff:
          "JSDOMによるHTML検証でCIの処理時間は増えますが、公開前にインラインスクリプトやリンク切れを検出できます。",
      },
    },
    microstore: {
      metrics: [
        {
          label: "コア API",
          value: "Hono API",
          detail: "Node.js単一プロセス構成",
        },
        {
          label: "状態管理",
          value: "SQLite WAL",
          detail: "実在庫と引当を厳密に分離",
        },
        {
          label: "リアルタイム",
          value: "SSE 配信",
          detail: "レジへの即時注文通知",
        },
        {
          label: "信頼性",
          value: "べき等性キー",
          detail: "回線断後の安全な再送制御",
        },
      ],
      axes: {
        persistence: "店舗・カタログ・レジ共有のSQLiteデータベース",
        concurrency: "単一ライターSQLite＋短期トランザクション",
        realtime: "Server-Sent Events（SSE）注文通知",
        security: "べき等性キーによる二重決済防止",
        footprint: "軽量単一Node.jsセルフホスト環境",
        coreTradeoff:
          "ローカルSQLiteで運用を極小化する代わりに、複数ノード同時書き込みには非対応としています。",
      },
    },
    "onelink-saas": {
      metrics: [
        {
          label: "構成設計",
          value: "ヘキサゴナル",
          detail: "Turborepo Next.js 16 + NestJS 12",
        },
        {
          label: "永続化",
          value: "PG16 + TSDB",
          detail: "RDBコア + 時系列ハイパーテーブル",
        },
        {
          label: "キャッシュ",
          value: "Redis + BullMQ",
          detail: "プロフィールのキャッシュとクリック記録キュー",
        },
        {
          label: "定期購入",
          value: "Stripe",
          detail: "プラン変更と請求書PDF",
        },
      ],
      axes: {
        persistence: "PostgreSQL 16 (Prisma 6) + TimescaleDB + Redis 7",
        concurrency: "複数インスタンスNestJS + BullMQ非同期ワーカー",
        realtime: "Edge ISR配信 + 非ブロッキングクリックビーコン",
        security: "5階層RBAC + Sentinel AI字句スキャン",
        footprint: "分散Dockerスタック（Next / Nest / PG / Redis）",
        coreTradeoff:
          "TimescaleDB＋Redis併用により高負荷耐性を得る反面、キャッシュ無効化と二重スキーマ管理が必須です。",
      },
    },
    "kerr-spacetime-workstation": {
      metrics: [
        {
          label: "GPU 描画",
          value: "WebGL 2.0",
          detail: "Three.js + GLSLレイマーチング",
        },
        {
          label: "積分器",
          value: "RK4 測地線",
          detail: "G = c = 1 のリアルタイム計算",
        },
        {
          label: "放射輸送",
          value: "Novikov-Thorne",
          detail: "リウヴィル I_obs = g^4 * I_em",
        },
        {
          label: "自己検証",
          value: "保存不変量",
          detail: "E・L_z・クレッチマン連続監視",
        },
      ],
      axes: {
        persistence: "サーバー不要のブラウザメモリ状態のみ",
        concurrency: "GLSL GPU並列演算 + クライアントRK4積分",
        realtime: "60fpsレイマーチング & 位相オシロスコープ",
        security: "完全静的クライアントバンドル（外部APIなし）",
        footprint: "GitHub Pages静的配信 + 端末GPUのみ",
        coreTradeoff:
          "ブラウザ内WebGL完結でゼロ導入を実現する一方、スパコンGRMHDほどの浮動小数点精度はありません。",
      },
    },
    "crowdsafe-physics": {
      metrics: [
        {
          label: "物理モデル",
          value: "HFV 社会力",
          detail: "弾性・摩擦・心理力の連成計算",
        },
        {
          label: "バックエンド",
          value: "FastAPI + WS",
          detail: "決定論的シミュレーション制御",
        },
        {
          label: "実験機能",
          value: "A/B シード固定",
          detail: "再現可能なパラメータ比較",
        },
        {
          label: "検証基盤",
          value: "HERMES",
          detail: "実証ベンチマークCLI検証",
        },
      ],
      axes: {
        persistence: "JSONシナリオ定義および実験結果エクスポート",
        concurrency: "非同期FastAPI + シード固定バッチ実験",
        realtime: "双方向WebSocketフレーム／テレメトリ配信",
        security: "分離された計算境界 + スキーマ検証",
        footprint: "Python 3 + NumPy + Uvicorn ASGI",
        coreTradeoff:
          "微視的HFVモデルは出口のアーチ閉塞を精密に再現しますが、空間分割なしではO(N^2)で計算が増えます。",
      },
    },
    fluenttube: {
      metrics: [
        {
          label: "プライバシー",
          value: "完全ローカル",
          detail: "端末内メディア＆Whisper文字起こし",
        },
        {
          label: "音声パイプライン",
          value: "FastAPI + FFmpeg",
          detail: "16kHz チャンク抽出処理",
        },
        {
          label: "永続化",
          value: "SQLite Jobs",
          detail: "中断再開可能なチェックポイント",
        },
        {
          label: "UI 構成",
          value: "React + Query",
          detail: "波形連動のオフライン再生画面",
        },
      ],
      axes: {
        persistence: "ローカルSQLite DB + 元動画ファイル非破壊保持",
        concurrency: "上限付き逐次処理キュー + 再開可能保存",
        realtime: "TanStack Query による処理進捗ポーリング",
        security: "localhost完結・外部クラウドへの動画送信ゼロ",
        footprint: "ローカル端末完結（React UI + Python ASR）",
        coreTradeoff:
          "Faster-Whisperのローカル実行は完全な秘匿性とゼロ課金を達成しますが、端末のCPU/GPU性能に依存します。",
      },
    },
    "reservation-microsystem": {
      metrics: [
        {
          label: "排他制御",
          value: "withImmediateLock",
          detail: "SQLite WAL 原子的予約ロック",
        },
        {
          label: "通知機能",
          value: "ネイティブPush",
          detail: "node:crypto製 RFC 8292/8291",
        },
        {
          label: "セッション",
          value: "HMAC-SHA256",
          detail: "HttpOnly + sessionVersion + SSRF",
        },
        {
          label: "動作環境",
          value: "650m Alpine",
          detail: "単一Dockerノード + ローテバックアップ",
        },
      ],
      axes: {
        persistence: "SQLite WAL (Prisma 6) + PushDeliveryアウトボックス",
        concurrency: "SQLiteの書き込み権取得後に空き状況を再確認",
        realtime: "役割別サーバーフィルタSSE（/api/events）でPII遮断",
        security: "HMAC-SHA256 Cookie・OAuth CSRF・無断キャンセル制御",
        footprint: "単一Dockerコンテナ（node:24-alpine・650m上限）",
        coreTradeoff:
          "自己完結SQLite WAL＋外部ブローカー不要のWeb Pushは1GB VMで安定動作する一方、単一ノード書き込みに限定されます。",
      },
    },
    "inside-link": {
      metrics: [
        {
          label: "データ基盤",
          value: "Turso / libSQL",
          detail: "Drizzle ORM + JSON復元",
        },
        {
          label: "認証境界",
          value: "単一オーナー",
          detail: "Better-Auth + GitHub OAuth",
        },
        {
          label: "ルーティング",
          value: "条件付き転送",
          detail: "言語・端末・OS・国・期限",
        },
        {
          label: "アクセス解析",
          value: "Privacy-First",
          detail: "CookieおよびIPアドレス非保存",
        },
      ],
      axes: {
        persistence: "Turso/libSQL (Drizzle ORM) + 非破壊JSON出力",
        concurrency: "Edge分散読取 + PIN保管庫レート制限",
        realtime: "管理画面1:1ライブプレビュー + 即時リダイレクト",
        security: "単一オーナーOAuth + scrypt PIN保管庫",
        footprint: "Serverless Next.js 16 + 軽量Edge DB",
        coreTradeoff:
          "CookieやIPの非保存により高いプライバシー保護を実現する反面、セッション横断のユニーク数計測は行いません。",
      },
    },
    "explora-bolivia": {
      metrics: [
        {
          label: "フロント",
          value: "Next.js",
          detail: "ShadcnモジュラーカタログUI",
        },
        {
          label: "バックエンド",
          value: "NestJS API",
          detail: "TypeORM による独立サービス境界",
        },
        {
          label: "データベース",
          value: "PostgreSQL",
          detail: "リレーショナル観光データ設計",
        },
        {
          label: "配信管理",
          value: "Docker + CI",
          detail: "GitLab での再現可能なビルド",
        },
      ],
      axes: {
        persistence: "TypeORMによるPostgreSQLリレーショナル定義",
        concurrency: "ステートレスNestJS APIコンテナ群",
        realtime: "標準的なSSR / RESTリクエスト応答",
        security: "Next.js・NestJS間の厳密なDTO型境界",
        footprint: "フロント／バックエンド分離Docker構成",
        coreTradeoff:
          "フロントとバックエンドの分離により独立開発しやすい反面、API契約とマイグレーション管理コストが倍増します。",
      },
    },
    "maxi-basquet": {
      metrics: [
        {
          label: "構成",
          value: "Django MVT",
          detail: "Pythonフルスタックモノリス",
        },
        {
          label: "データベース",
          value: "PostgreSQL",
          detail: "大会記録の参照整合性",
        },
        {
          label: "画面層",
          value: "Bootstrap",
          detail: "対戦表・選手・順位管理UI",
        },
        {
          label: "整合性",
          value: "DB制約重視",
          detail: "アプリ規則＋SQL制約の二段構え",
        },
      ],
      axes: {
        persistence: "Django ORM + PostgreSQLリレーショナルテーブル",
        concurrency: "WSGI/ASGIリクエスト単位トランザクション",
        realtime: "サーバー描画HTMLフォームおよび一覧表",
        security: "Django標準CSRF・パラメータ化ORM・管理権限",
        footprint: "一体型Djangoモノリス + 単一PostgreSQL",
        coreTradeoff:
          "Django統合環境により大会運営機能を迅速に開発できる一方、リアルタイム更新追加には別スクリプトが要ります。",
      },
    },
    "long-old-live": {
      metrics: [
        {
          label: "実行環境",
          value: "フレームワーク無",
          detail: "素のJS + セマンティックHTML/CSS",
        },
        {
          label: "バックエンド",
          value: "Firebase",
          detail: "マネージドBaaS永続化",
        },
        {
          label: "対象設計",
          value: "アクセシブル",
          detail: "高齢者向け明快な運動UI",
        },
        {
          label: "レイアウト",
          value: "Bootstrap",
          detail: "軽量レスポンシブ構造",
        },
      ],
      axes: {
        persistence: "FirebaseクラウドDBおよびセキュリティルール",
        concurrency: "BaaS管理のクライアントリスナー",
        realtime: "ブラウザ標準DOMイベント直接処理",
        security: "UIから独立したFirebaseアクセスルール",
        footprint: "極小の静的HTML/CSS/JSアセット群",
        coreTradeoff:
          "ブラウザネイティブAPIのみで軽量さを最大化できますが、機能拡張時の状態管理規律は自前維持が必要です。",
      },
    },
  },
};

export function getProjectTelemetry(
  id: ProjectId,
  lang: Lang = "en",
): ProjectTelemetry {
  return telemetryByLang[lang]?.[id] ?? telemetryByLang.en[id];
}

export function getAllProjectTelemetry(
  lang: Lang = "en",
): Record<ProjectId, ProjectTelemetry> {
  return telemetryByLang[lang] ?? telemetryByLang.en;
}
