import type { ExperienceItem } from "../../../types";

export const experience: ExperienceItem[] = [
  {
    id: "independent-systems-engineer",
    title: "ソフトウェアエンジニア",
    company: "Freelance",
    date: "2025年2月 – 現在",
    workMode: "リモート",
    employment: "案件単位",
    description: "中小企業の業務のデジタル化を支援しています。",
    responsibilities: [
      "在庫管理や業務フローの自動化のために、各社のニーズに合わせたソフトウェアを開発しました。",
      "企業サイト、ランディングページ、オンラインストアを制作。",
    ],
    tags: ["TypeScript", "Next.js", "NestJS", "PostgreSQL"],
  },
  {
    id: "qhanasoft",
    title: "ソフトウェア開発・導入支援・サポート",
    company: "QhanaSoft",
    date: "2026年7月 – 11月",
    workMode: "リモート",
    location: "ボリビア",
    employment: "フルタイム・有期",
    description:
      "顧客へのヒアリングを通じて業務の流れを把握し、要望をソフトウェア要件にまとめて開発チームと共有。",
    responsibilities: [
      "顧客ごとの業務フローに合わせてシステムを導入し、個別機能の開発に参加。",
      "ビデオ通話で操作方法を説明し、顧客からの質問に対応。不具合報告を記録し、ドキュメントを確認して修正を実施。",
    ],
    tags: ["Next.js", "React", "PostgreSQL", "SQLite", "Bootstrap", "MUI"],
  },
  {
    id: "dtic-fullstack-intern",
    title: "ソフトウェア開発インターン",
    company: "DTIC · Universidad Mayor de San Simón (UMSS)",
    date: "2024年8月 – 12月",
    workMode: "出社",
    location: "コチャバンバ",
    description:
      "大学がMERCOSURに書類を提出する際、未対応の要件を追跡できるシステムを開発しました。",
    responsibilities: [
      "大学のMERCOSUR対応システムについて、関係者へのヒアリングを基に要件を定義。業務フローをUMLでモデル化し、PostgreSQLのデータベースを設計。",
      "ReactとPHP（Yii2）でモジュール構成のアプリケーションをゼロから開発し、提出手続きの一部を自動化しました。",
    ],
    tags: ["React", "PHP (Yii2)", "PostgreSQL", "GitLab", "UML"],
  },
];
