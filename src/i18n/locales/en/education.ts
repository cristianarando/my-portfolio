import type { AcademicItem } from "../../../types";
export type { AcademicItem };

export const education: AcademicItem[] = [
  {
    id: "cambridge",
    title: "Student at Cambridge English Centre",
    institution: "Cambridge English Centre",
    date: "March 2025 – Present",
    location: "Remote",
    description:
      "Currently enrolled in advanced English studies at the Cambridge English Centre, focusing on professional and academic communication skills, exam preparation, and fluency development.",
    logo: "/src/assets/images/certs/cec.webp",
  },
  {
    id: "umss-dip",
    title:
      "Postgraduate Diploma in Information and Communication Technology Security",
    institution: "Graduate School, Universidad Mayor de San Simón (UMSS)",
    date: "Feb 2024 – Dec 2024",
    location: "Cochabamba, Bolivia",
    description:
      "Application Security, Network Security, Vulnerability Assessment, Information Security Management and Security Governance. I assessed the SISGAA web application and its APIs against the OWASP Top 10 and API Security Top 10. I recommended fixes for access control issues.",
    logo: "/src/assets/images/certs/posgradoumss.webp",
    gpa: "90/100",
    link: {
      text: "Read the published research",
      url: "blog/my-final-project/",
    },
  },
  {
    id: "umss-lic",
    title: "Bachelor of Science in Systems Engineering",
    institution: "Universidad Mayor de San Simón (UMSS)",
    date: "Feb 2019 – Dec 2023",
    location: "Cochabamba, Bolivia",
    description:
      "Data Structures and Algorithms, Software Engineering, Database Systems, Operating Systems, and Computer Networks.",
    logo: "/src/assets/images/certs/umss.webp",
  },
];
