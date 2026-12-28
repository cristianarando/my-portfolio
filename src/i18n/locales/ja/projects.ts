import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Astroで5言語に対応したポートフォリオを構築しました。アシスタントはBM25とBGE-M3を組み合わせ、私のプロジェクトや記事から回答の根拠を探します。",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "ボリビアの小売店向けに開発したセルフホスト型の販売管理システム。顧客は WhatsApp で注文でき、店舗スタッフは店頭販売、在庫、レジの現金を支店ごとに管理できます。",
  },
  "onelink-saas": {
    summary:
      "リンクを1ページに集約し、クリック数の分析とStripeでの定期購読に対応。",
    title: "OneLink SaaS",
    description:
      "プロフィールやWebサイト、投稿を1ページにまとめ、1つのリンクで共有できるSaaSを開発しました。Stripeで定期購入の管理、プラン変更、請求書のPDFダウンロードができます。ダッシュボードではクリック数の多いリンクや訪問者の国を確認できます。",
  },
  "kerr-spacetime-workstation": {
    summary:
      "回転するブラックホールの周りで光がどのように曲がるかを観察できます。",
    title: "Kerr Spacetime Workstation - 数値相対論＆WebGL",
    description:
      "WebGL 2.0、Three.js、GLSLシェーダーによる回転ブラックホール（カー時空）と降着円盤のリアルタイム数値相対論ワークステーション。",
  },
  "crowdsafe-physics": {
    summary:
      "避難をシミュレーションし、間取りの違いが人の流れに与える影響を観察できます。",
    title: "CrowdSafe-Physics - 歩行者力学・避難シミュレーション",
    description:
      "PythonとFastAPIで構築された、HFV社会力モデルに基づく群衆力学・避難実験のための対話型研究スタジオ。",
  },
  fluenttube: {
    summary: "手元の動画を使い、一文ずつ英語を練習できます。",
    title: fluenttube.title,
    description: fluenttube.description,
  },
  "reservation-microsystem": {
    summary: "予約、リマインダーの受信、カレンダーへの登録ができます。",
    title: "Reservation Microsystem",
    description:
      "各店舗のサービス、スタッフ、営業時間に合わせて設定できる予約システムを開発。予約状況のリアルタイム更新とリマインダーの自動送信を実装。予約をGoogleカレンダーに追加したり、他のアプリ用にカレンダーファイルをダウンロードしたりできる機能を実装。",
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
