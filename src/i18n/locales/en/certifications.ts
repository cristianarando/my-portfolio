import type { CertificationCategory } from "../../../types";

export const certifications: CertificationCategory[] = [
  {
    id: "ai",
    name: "Artificial Intelligence",
    items: [
      {
        id: "udemy-ai-agentic-track",
        title: "AI Engineer Agentic Track: The Complete Agent & MCP Course",
        institution: "Udemy Business",
        date: "December 2026",
        description:
          "Completed a 21-hour course on building AI agents and connecting them to tools through the Model Context Protocol (MCP).",
        link: "https://drive.google.com/file/d/1eVLnHOcbIXxFTfwmGg6FQs-Ezq6JqnLE/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "udemy-ai-sdlc",
        title: "AI SDLC: The AI-Native Software Engineer in the Agentic Era",
        institution: "Udemy Business",
        date: "December 2026",
        description:
          "Completed a 10-hour course on using AI agents throughout the software development life cycle (SDLC).",
        link: "https://drive.google.com/file/d/1njVOHavFaC60240ZiUWwS8Ki9Q0ia2ut/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "anthropic-ai-fluency",
        title: "AI Fluency for Small Businesses",
        institution: "Anthropic Education",
        date: "June 2026",
        description:
          "Completed a course on AI fluency, focusing on using Claude and generative AI solutions to optimize small business workflows.",
        link: "https://verify.skilljar.com/c/o8qcyn4zjny6",
        logo: "/src/assets/images/certs/anthropic.webp",
      },
      {
        id: "anthropic-mcp-advanced",
        title: "Model Context Protocol: Advanced Topics",
        institution: "Anthropic Education",
        date: "June 2026",
        description:
          "Completed a course on Model Context Protocol, focusing on building custom MCP servers, secure context sharing, and connecting advanced data sources to LLMs.",
        link: "https://verify.skilljar.com/c/gepbvmqygu8v",
        logo: "/src/assets/images/certs/anthropic.webp",
      },
      {
        id: "anthropic-claude-code",
        title: "Claude Code in Action",
        institution: "Anthropic Education",
        date: "May 2026",
        description:
          "Completed a course on Claude Code, focusing on leveraging Anthropic's agentic CLI tool for code editing, terminal commands, and automated development tasks.",
        link: "https://verify.skilljar.com/c/225fw8837oo8",
        logo: "/src/assets/images/certs/anthropic.webp",
      },
      {
        id: "devtalles-openai-react-nest",
        title: "OpenAI: Ejercicios prácticos y asistentes con React + NestJS",
        institution: "DevTalles",
        date: "April 2024",
        description:
          "Completed a course on OpenAI assistant integration, covering building practical generative AI applications with React frontend and NestJS backend.",
        link: "https://cursos.devtalles.com/certificates/blhvfvmceg",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
    ],
  },
  {
    id: "fullstack",
    name: "Full Stack Development",
    items: [
      {
        id: "nextjs-fullstack",
        title: "Next.js: The React Framework for Production",
        institution: "DevTalles",
        date: "June 2024",
        description:
          "Completed a comprehensive course on Next.js, covering SSR, SSG, hooks, best practices, and deployment.",
        link: "https://cursos.devtalles.com/certificates/ot6ijhzpfs",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
      {
        id: "nestjs-microservices",
        title: "NestJS + Microservices: Scalable and Modular Applications",
        institution: "DevTalles",
        date: "May 2024",
        description:
          "Completed a course on NestJS and microservices, focusing on building scalable and modular applications.",
        link: "https://cursos.devtalles.com/certificates/q52zqaoqna",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
      {
        id: "react-pro",
        title: "React PRO: Lleva tus bases al siguiente nivel",
        institution: "DevTalles",
        date: "April 2024",
        description:
          "Advanced React course covering design patterns, state management, custom hooks, performance optimization, and TypeScript integration.",
        link: "https://cursos.devtalles.com/certificates/8hfx0odnmi",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
      {
        id: "node-rest-auth",
        title: "Node - REST Authentication with Clean Architecture",
        institution: "DevTalles",
        date: "April 2024",
        description:
          "Completed a course on Node.js authentication using Clean Architecture principles, enhancing security and maintainability.",
        link: "https://cursos.devtalles.com/certificates/icacthbzrc",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
      {
        id: "modern-javascript",
        title: "Modern JavaScript: Guide to Mastering the Language",
        institution: "DevTalles",
        date: "August 2023",
        description:
          "Completed a course on modern JavaScript, covering ES6+ features, asynchronous programming, and best practices.",
        link: "https://cursos.devtalles.com/certificates/jyflbutxb0",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
    ],
  },
  {
    id: "web-security",
    name: "Web Security",
    items: [
      {
        id: "udemy-ai-security",
        title: "AI Security: Secure AI Agents, LLM Apps & Coding Agents",
        institution: "Udemy Business",
        date: "December 2026",
        description:
          "Completed a 2-hour course on securing AI agents, applications that use large language models (LLMs), and coding agents.",
        link: "https://drive.google.com/file/d/1JKeM-kn1qeNCAdwnH9oYgLKxz_tkCJ5r/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "udemy-iso-27001",
        title: "ISO/IEC 27001:2022 Lead Implementer",
        institution: "Udemy Business",
        date: "December 2026",
        description:
          "Completed a 12.5-hour course on implementing an information security management system (ISMS) under ISO/IEC 27001:2022.",
        link: "https://drive.google.com/file/d/1Lm3bB-yl9aRBtDhyOp28C073_hOmK7Nn/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "api-pentest",
        title: "API Penetration Testing",
        institution: "APISEC",
        date: "May 2024",
        description:
          "Completed a course on API penetration testing, focusing on identifying and exploiting vulnerabilities in web APIs using the OWASP API Security Top 10 2023.",
        link: "https://www.credly.com/badges/b845b494-cb64-4434-8cec-9e24e696c310/public_url",
        logo: "/src/assets/images/certs/apisec.webp",
      },
    ],
  },
  {
    id: "software-foundations",
    name: "Software Foundations",
    items: [
      {
        id: "udemy-software-architecture",
        title: "Software Architecture & Design of Modern Large Scale Systems",
        institution: "Udemy Business",
        date: "November 2026",
        description:
          "Completed an 8-hour course on software architecture and large-scale system design, covering scalability, high availability, distributed architectures, and architectural decision-making.",
        link: "https://drive.google.com/file/d/1R4SggqaN1L0zMBMuPr46O6CBSNmiE3d1/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "solid-clean-code",
        title: "SOLID Principles and Clean Code",
        institution: "DevTalles",
        date: "April 2024",
        description:
          "Completed a course on SOLID principles and Clean Code practices, enhancing software design and maintainability.",
        link: "https://cursos.devtalles.com/certificates/fbyc1og4td",
        logo: "/src/assets/images/certs/devtalles.webp",
      },
      {
        id: "software-foundations-escuelait",
        title: "Software Foundations",
        institution: "EscuelaIT",
        date: "August 2023",
        description:
          "Completed a course on software foundations, covering key concepts in software development, including design patterns, architecture, and best practices.",
        link: "https://escuela.it/certificado/CERT-6bUoExVq",
        logo: "/src/assets/images/certs/escuelait.webp",
      },
      {
        id: "java-escuelait",
        title: "Programming with Java",
        institution: "EscuelaIT",
        date: "July 2023",
        description:
          "Completed a course on Java programming, focusing on object-oriented programming principles, data structures, and algorithms.",
        link: "https://escuela.it/certificado/CERT-neGp23aM",
        logo: "/src/assets/images/certs/escuelait.webp",
      },
      {
        id: "git-coursera",
        title: "Version Control with Git",
        institution: "Coursera - Atlassian",
        date: "January 2023",
        description:
          "Completed a course on version control using Git, covering branching, merging, and collaboration workflows.",
        link: "https://coursera.org/share/b90c858376ed4333bb46c751295dcd67",
        logo: "/src/assets/images/certs/coursera.webp",
      },
      {
        id: "diff-equations",
        title: "Differential Equations for Engineers",
        institution: "Coursera - The Hong Kong University",
        date: "December 2022",
        description:
          "Completed a course on differential equations, focusing on applications in engineering and technology.",
        link: "https://coursera.org/share/b2dd83ae991c55dc66cf59fee04730a4",
        logo: "/src/assets/images/certs/coursera.webp",
      },
    ],
  },
  {
    id: "networks",
    name: "Networks",
    items: [
      {
        id: "ccna-enterprise",
        title: "CCNA: Enterprise Networking, Security, and Automation",
        institution: "Cisco",
        date: "January 2024",
        description:
          "Completed the CCNA Enterprise Networking, Security, and Automation course, covering advanced networking concepts and security practices.",
        link: "https://www.credly.com/badges/5850eb71-fb55-4692-b3d1-4402a12887d5/public_url",
        logo: "/src/assets/images/certs/cisco.webp",
      },
      {
        id: "ccna-switching",
        title: "CCNA: Switching, Routing, and Wireless Essentials",
        institution: "Cisco",
        date: "July 2023",
        description:
          "Completed the CCNA Switching, Routing, and Wireless Essentials course, focusing on network design, configuration, and troubleshooting.",
        link: "https://www.credly.com/badges/30da6658-bb81-470e-ba01-fe922d220168/public_url",
        logo: "/src/assets/images/certs/cisco.webp",
      },
      {
        id: "ccna-intro",
        title: "CCNA: Introduction to Networks",
        institution: "Cisco",
        date: "January 2023",
        description:
          "Completed the CCNA Introduction to Networks course, covering networking fundamentals, IP addressing, and basic network security.",
        link: "https://www.credly.com/badges/7828169a-a251-4156-9cc4-6badc6c3799b/public_url",
        logo: "/src/assets/images/certs/cisco.webp",
      },
    ],
  },
  {
    id: "leadership-entrepreneurship",
    name: "Leadership & Entrepreneurship",
    items: [
      {
        id: "udemy-lean-startup",
        title: "Create Startups and Innovation with Lean Startup Methodology",
        institution: "Udemy Business",
        date: "November 2026",
        description:
          "Completed a 14.5-hour course on Lean Startup methodology, focusing on startup creation, innovation frameworks, MVP validation, and customer development.",
        link: "https://drive.google.com/file/d/1n543DKvcXAjXrQBtnXV_hmoYJOENG2Qb/view",
        logo: "/src/assets/images/certs/udemy.webp",
      },
      {
        id: "aspire-leaders-2026",
        title: "Aspire Leaders Program",
        institution: "Aspire Institute",
        date: "July 2026",
        description:
          "Completed all modules (40 hours of coursework) of the 2026 Aspire Leaders Program, developing leadership, critical thinking, communication, and global social impact skills.",
        link: "https://drive.google.com/file/d/199CuddhayXyIj2Bpkx7ZD-cyPyKYW07J/view",
        logo: "/src/assets/images/certs/aspire.webp",
      },
    ],
  },
  {
    id: "academic-distinctions",
    name: "Academic Distinctions",
    items: [
      {
        id: "excellent-student",
        title: "Excellent Student Recognition",
        institution: "High School Senior Year",
        date: "December 2018",
        description:
          "Recognized as an excellent student for outstanding academic performance during my final year of high school.",
        link: "https://drive.google.com/file/d/1ijJqIJjJ7dsUUxPuLJD1nCyyYeaErVRa/view",
        logo: "/src/assets/images/certs/award.webp",
      },
    ],
  },
  {
    id: "linguistics",
    name: "Linguistics",
    items: [
      {
        id: "efset-b2",
        title: "EF SET English Certificate B2 Upper Intermediate",
        institution: "EF Standard English Test",
        date: "November 2023",
        description:
          "Achieved a B2 Upper Intermediate level in English proficiency, demonstrating the ability to communicate effectively in professional settings.",
        link: "https://www.efset.org/cert/eHmQk3",
        logo: "/src/assets/images/certs/efset.webp",
      },
    ],
  },
  {
    id: "methodologies",
    name: "Methodologies",
    items: [
      {
        id: "agile-jira",
        title: "Agile with Atlassian Jira",
        institution: "Coursera - Atlassian",
        date: "July 2023",
        description:
          "Completed a course on Agile methodologies using Atlassian Jira, focusing on project management and team collaboration.",
        link: "https://coursera.org/share/b97617897c0dc270bad0c9d1fcb34c37",
        logo: "/src/assets/images/certs/coursera.webp",
      },
    ],
  },
];

export default certifications;
