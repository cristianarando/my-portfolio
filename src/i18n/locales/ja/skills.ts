import type { SkillCategory } from "../../../types";
import { technicalSkills } from "../../../data/skills.ts";

export const skills: SkillCategory[] = [
  {
    id: "languages",
    name: "言語",
    icon: "code",
    description: "プログラミング言語",
    roleNote:
      "FluentTubeでは画面にTypeScript、音声処理にPythonを使っています。",
    items: [...technicalSkills.languages],
  },
  {
    id: "frontend",
    name: "フロントエンド",
    icon: "monitor",
    description: "Web画面とコンポーネント",
    roleNote:
      "OneLinkではリンク別のクリック数と国別の訪問数を表示する画面を設計しました。",
    items: [...technicalSkills.frontend],
  },
  {
    id: "backend",
    name: "バックエンド",
    icon: "server",
    description: "サービスと業務ロジック",
    roleNote: "FluentTubeではFastAPIで練習の進捗を保存します。",
    items: [...technicalSkills.backend],
  },
  {
    id: "databases",
    name: "データベース",
    icon: "database",
    description: "データベースとキャッシュ",
    roleNote:
      "DTICではPostgreSQLでデータベースを設計し、Reservation Microsystemでは予約の保存にSQLiteを使いました。",
    items: [...technicalSkills.databases],
  },
  {
    id: "devops",
    name: "DevOps",
    icon: "terminal",
    description: "バージョン管理、統合、デプロイ",
    roleNote: "DTICではGitLab、Reservation MicrosystemではDockerを使いました。",
    items: [...technicalSkills.devops],
  },
  {
    id: "security",
    name: "セキュリティ",
    icon: "shield",
    description: "アプリケーションとAPIの評価",
    roleNote: "OWASPの指針に沿ってSISGAAとAPIのアクセス制御を評価しました。",
    items: [...technicalSkills.security],
  },
  {
    id: "ai",
    name: "AI活用",
    icon: "sparkles",
    description: "ソフトウェア開発でのAIツールの活用",
    roleNote:
      "コーディング支援ツールで解決策を検討し、テストで変更を確認します。",
    items: [...technicalSkills.ai],
  },
  {
    id: "soft-skills",
    name: "強み",
    icon: "brain",
    description: "未知の課題への取り組み方",
    roleNote: "実装の前に顧客へのヒアリングで要件を明確にします。",
    items: ["戦略的思考力", "分析力", "適応力", "独学力"],
  },
];
