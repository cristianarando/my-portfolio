import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Astro 7 SSG、unsafe-inlineなしの厳格なCSP、BM25＋BGE-M3ハイブリッド検索、Satori製Open Graph画像生成、ビルド後自動監査を備えた5言語エンジニアリングポートフォリオ＆デジタルツイン。",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "ボリビアの小売店向けに開発したセルフホスト型の販売管理システム。顧客は WhatsApp で注文でき、店舗スタッフは店頭販売、在庫、レジの現金を支店ごとに管理できます。",
  },
  "onelink-saas": {
    title: "OneLink SaaS - リンクインバイオ＆クリエイター分析基盤",
    description:
      "Next.js 16、NestJS 12、PostgreSQL、TimescaleDB、Redis、BullMQ、Dockerを採用した高性能・高可用性リンクインバイオSaaSプラットフォーム。",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - 数値相対論＆WebGL",
    description:
      "WebGL 2.0、Three.js、GLSLシェーダーによる回転ブラックホール（カー時空）と降着円盤のリアルタイム数値相対論ワークステーション。",
  },
  "crowdsafe-physics": {
    title: "CrowdSafe-Physics - 歩行者力学・避難シミュレーション",
    description:
      "PythonとFastAPIで構築された、HFV社会力モデルに基づく群衆力学・避難実験のための対話型研究スタジオ。",
  },
  fluenttube: { title: fluenttube.title, description: fluenttube.description },
  "reservation-microsystem": {
    title: "Reservas App - マルチスタッフ予約管理・オンラインブッキング基盤",
    description:
      "Next.js 16、TypeScript、Prisma、SSEリアルタイム同期、RFC 8292/8291ネイティブWeb Push、PWA、Dockerで構築したモジュラー型予約管理プラットフォーム。",
  },
  "inside-link": {
    title: "InsideLink - セルフホスト短縮リンク・公開ディレクトリ＆HUB基盤",
    description:
      "Next.js 16、React 19、Drizzle ORM、Turso/libSQL、Better-Authで構築したセルフホスト型短縮リンクエンジンと公開ディレクトリ。モノクロHUBカード、条件付きルーティング、PIN保管庫、QRスタジオ、プライバシー重視の分析機能を備えます。",
  },
  "explora-bolivia": {
    title: "Explora Bolivia - Travel Guide App",
    description:
      "ボリビアの観光地、宿泊施設、地元文化に関する情報を提供するNext.jsとNestJSで構築された旅行ガイドWebアプリケーション。",
  },
  "maxi-basquet": {
    title: "Maxi Basquet - Basketball Team Management",
    description:
      "DjangoとBootstrapで構築された、選手統計、試合日程、チーム順位を含むバスケットボールチーム管理用Webアプリケーション。",
  },
  "long-old-live": {
    title: "Long Old Live+",
    description:
      "高齢者の健康維持を目的とし、筋肉トレーニングや頭脳活動を提供するWebサイト。JavaScript、HTML、CSSで開発。",
  },
} satisfies ProjectCopy;
