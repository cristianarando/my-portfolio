import type { Locale } from "../src/lib/portfolio-rag/corpus.ts";

export const cases: {
  id: string;
  locale: Locale;
  question: string;
  entities: string[];
}[] = [
  {
    id: "es-01",
    locale: "es",
    question: "¿Qué construyó Cristian para aprender inglés con YouTube?",
    entities: ["fluenttube"],
  },
  {
    id: "es-02",
    locale: "es",
    question: "¿En qué se diferencian CrowdSafe y Kerr?",
    entities: ["crowdsafe-physics", "kerr-spacetime-workstation"],
  },
  {
    id: "es-03",
    locale: "es",
    question: "¿Cómo manejas stock por sucursal y reservas de pedidos?",
    entities: ["microstore"],
  },
  {
    id: "es-04",
    locale: "es",
    question: "¿Cuál de tus proyectos simula el movimiento de peatones?",
    entities: ["crowdsafe-physics"],
  },
  {
    id: "es-05",
    locale: "es",
    question: "¿Dónde puedo ver la simulación de agujeros negros en WebGL?",
    entities: ["kerr-spacetime-workstation"],
  },
  {
    id: "es-06",
    locale: "es",
    question: "¿Qué trabajó Cristian en su pasantía en DTIC?",
    entities: ["dtic"],
  },
  {
    id: "es-07",
    locale: "es",
    question: "¿Qué diferencias tienen Microstore e InsideLink?",
    entities: ["microstore", "inside-link"],
  },
  {
    id: "es-08",
    locale: "es",
    question: "¿Cuál es la capital de Francia?",
    entities: [],
  },
  {
    id: "es-09",
    locale: "es",
    question: "¿Cuál es tu tarifa por hora?",
    entities: [],
  },
  {
    id: "es-10",
    locale: "es",
    question: "¿Qué app tiene diccionario IPA británico y dictado?",
    entities: ["fluenttube"],
  },
  {
    id: "en-01",
    locale: "en",
    question: "Which project uses gravitational simulations?",
    entities: ["kerr-spacetime-workstation"],
  },
  {
    id: "en-02",
    locale: "en",
    question: "What is the difference between CrowdSafe and Kerr?",
    entities: ["crowdsafe-physics", "kerr-spacetime-workstation"],
  },
  {
    id: "en-03",
    locale: "en",
    question: "How does the app for British English handle transcription?",
    entities: ["fluenttube"],
  },
  {
    id: "en-04",
    locale: "en",
    question:
      "Did you design reservations and inventory by branch for a store?",
    entities: ["microstore"],
  },
  {
    id: "en-05",
    locale: "en",
    question: "Where can I see the appointment booking system?",
    entities: ["reservation-microsystem"],
  },
  {
    id: "en-06",
    locale: "en",
    question: "Which project makes shareable link-in-bio pages?",
    entities: ["inside-link"],
  },
  {
    id: "en-07",
    locale: "en",
    question: "How does FluentTube differ from Microstore?",
    entities: ["fluenttube", "microstore"],
  },
  {
    id: "en-08",
    locale: "en",
    question: "What is the population of Canada?",
    entities: [],
  },
  {
    id: "en-09",
    locale: "en",
    question: "Are you available tomorrow morning?",
    entities: [],
  },
  {
    id: "en-10",
    locale: "en",
    question: "What did Cristian build during the DTIC internship?",
    entities: ["dtic"],
  },
  {
    id: "en-11",
    locale: "en",
    question: "What experience does Cristian have with FastAPI?",
    entities: ["fluenttube"],
  },
  {
    id: "en-12",
    locale: "en",
    question: "What did he write about OWASP penetration testing at UMSS?",
    entities: ["article-my-final-project"],
  },
  {
    id: "de-01",
    locale: "de",
    question: "Wie funktioniert FluentTube?",
    entities: ["fluenttube"],
  },
  {
    id: "de-02",
    locale: "de",
    question: "Was hat er im DTIC-Praktikum entwickelt?",
    entities: ["dtic"],
  },
  {
    id: "de-03",
    locale: "de",
    question: "Wie hoch ist sein Stundensatz?",
    entities: [],
  },
  {
    id: "ru-01",
    locale: "ru",
    question: "Как работает проект FluentTube?",
    entities: ["fluenttube"],
  },
  {
    id: "ru-02",
    locale: "ru",
    question: "Чем Кристиан занимался на стажировке в DTIC?",
    entities: ["dtic"],
  },
  {
    id: "ru-03",
    locale: "ru",
    question: "Какая у него почасовая ставка?",
    entities: [],
  },
  {
    id: "ja-01",
    locale: "ja",
    question: "FluentTubeはどのように動きますか？",
    entities: ["fluenttube"],
  },
  {
    id: "ja-02",
    locale: "ja",
    question: "DTICのインターンシップでは何を開発しましたか？",
    entities: ["dtic"],
  },
  {
    id: "ja-03",
    locale: "ja",
    question: "時給はいくらですか？",
    entities: [],
  },
  {
    id: "contact-01",
    locale: "en",
    question: "your linkedin?",
    entities: ["contact-linkedin"],
  },
  {
    id: "contact-02",
    locale: "es",
    question: "¿Dónde puedo ver tu CV?",
    entities: ["contact-cv"],
  },
  {
    id: "profile-01",
    locale: "es",
    question: "¿Cuál es tu autor favorito?",
    entities: ["profile-favourite-author-impactful-books"],
  },
  {
    id: "profile-02",
    locale: "en",
    question: "What is your favorite movie and what video games do you like?",
    entities: ["profile-movies-video-games"],
  },
  {
    id: "profile-03",
    locale: "es",
    question: "¿Por qué este diseño espacial en tu portafolio?",
    entities: ["profile-cosmic-portfolio-design-symbolism"],
  },
  {
    id: "profile-04",
    locale: "en",
    question: "What is your greatest weakness?",
    entities: ["profile-personality-strengths-greatest-weakness"],
  },
];
