import type { AcademicItem } from "../en/education";

export const education: AcademicItem[] = [
  {
    id: "cambridge",
    title: "Estudiante en Cambridge English Centre",
    institution: "Cambridge English Centre",
    date: "Marzo 2025 – Presente",
    location: "Remoto",
    description:
      "Actualmente inscrito en estudios avanzados de inglés en Cambridge English Centre, enfocado en habilidades de comunicación profesional y académica, preparación de exámenes y desarrollo de fluidez.",
    logo: "/src/assets/images/certs/cec.webp",
  },
  {
    id: "umss-dip",
    title:
      "Diplomado · Seguridad en Tecnologías de la Información y Comunicación",
    institution:
      "Escuela Universitaria de Posgrado, Universidad Mayor de San Simón (UMSS)",
    date: "feb. 2024 – dic. 2024",
    location: "Cochabamba, Bolivia",
    description:
      "Seguridad de aplicaciones y redes, evaluación de vulnerabilidades, gestión y gobierno de la seguridad de la información. Evalué la aplicación web SISGAA y sus API según OWASP Top 10 y API Security Top 10. Propuse correcciones para los problemas de control de acceso.",
    logo: "/src/assets/images/certs/posgradoumss.webp",
    gpa: "90/100",
    link: {
      text: "Leer el informe del proyecto",
      url: "blog/my-final-project/",
    },
  },
  {
    id: "umss-lic",
    title: "Licenciatura en Ingeniería de Sistemas",
    institution: "Universidad Mayor de San Simón (UMSS)",
    date: "feb. 2019 – dic. 2023",
    location: "Cochabamba, Bolivia",
    description:
      "Estructuras de datos y algoritmos, ingeniería de software, bases de datos, sistemas operativos y redes de computadoras.",
    logo: "/src/assets/images/certs/umss.webp",
  },
];
