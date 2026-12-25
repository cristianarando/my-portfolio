import type { AcademicItem } from "../en/education";

export const education: AcademicItem[] = [
  {
    id: "cambridge",
    title: "ケンブリッジ・イングリッシュ・センターの学生",
    institution: "Cambridge English Centre",
    date: "2025年3月 – 現在",
    location: "リモート",
    description:
      "現在、ケンブリッジ・イングリッシュ・センターで上級英語を学んでおり、ビジネスおよびアカデミックなコミュニケーションスキル、試験対策、および流暢さの向上に焦点を当てています。",
    logo: "/src/assets/images/certs/cec.webp",
  },
  {
    id: "umss-dip",
    title: "情報通信技術（ICT）セキュリティ（大学院ディプロマ）",
    institution: "大学院, Universidad Mayor de San Simón (UMSS)",
    date: "2024年2月 – 12月",
    location: "ボリビア・コチャバンバ",
    description:
      "アプリケーション・ネットワークセキュリティ、脆弱性評価、情報セキュリティ管理、セキュリティガバナンス。OWASP Top 10とAPI Security Top 10に基づき、WebアプリケーションSISGAAとそのAPIを評価。アクセス制御の問題に対する改善策を提案。",
    logo: "/src/assets/images/certs/posgradoumss.webp",
    gpa: "90/100",
    link: { text: "研究内容を読む", url: "blog/my-final-project/" },
  },
  {
    id: "umss-lic",
    title: "システム工学 学士",
    institution: "Universidad Mayor de San Simón (UMSS)",
    date: "2019年2月 – 2023年12月",
    location: "ボリビア・コチャバンバ",
    description:
      "データ構造とアルゴリズム、ソフトウェア工学、データベース、オペレーティングシステム、コンピュータネットワーク。",
    logo: "/src/assets/images/certs/umss.webp",
  },
];
