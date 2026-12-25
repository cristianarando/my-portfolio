import type { Lang } from "../i18n/utils";
import type { Project, SkillCategory } from "../types";
import type { ProjectId } from "./projects";

export type SkillDomainId =
  | "languages"
  | "frontend"
  | "backend"
  | "databases"
  | "devops"
  | "security"
  | "ai"
  | "soft-skills";

export interface TopologyProjectEvidence {
  id: ProjectId;
  title: string;
  category: string;
  url: string;
  matchedSkills: string[];
}

export interface TopologyNode {
  id: SkillDomainId;
  name: string;
  description: string;
  constellation: string;
  alpha: string;
  roleNote: string;
  x: number;
  y: number;
  items: string[];
  connections: SkillDomainId[];
  projects: TopologyProjectEvidence[];
}

export interface TopologyEdge {
  from: SkillDomainId;
  to: SkillDomainId;
}

export interface SkillsTopology {
  lang: Lang;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

const NODE_META: Record<
  SkillDomainId,
  {
    x: number;
    y: number;
    constellation: string;
    alpha: string;
  }
> = {
  languages: { x: 135, y: 115, constellation: "CYGNUS", alpha: "Deneb" },
  frontend: { x: 320, y: 95, constellation: "LYRA", alpha: "Vega" },
  databases: { x: 505, y: 115, constellation: "CASSIOPEIA", alpha: "Schedar" },
  ai: { x: 115, y: 300, constellation: "PEGASUS", alpha: "51 Pegasi" },
  backend: { x: 320, y: 290, constellation: "URSA MAJOR", alpha: "Dubhe" },
  security: { x: 525, y: 300, constellation: "DRACO", alpha: "Eltanin" },
  "soft-skills": { x: 185, y: 475, constellation: "AQUILA", alpha: "Altair" },
  devops: { x: 455, y: 475, constellation: "ORION", alpha: "Alnilam" },
};

export const TOPOLOGY_EDGES: readonly TopologyEdge[] = [
  { from: "languages", to: "frontend" },
  { from: "languages", to: "backend" },
  { from: "languages", to: "ai" },
  { from: "frontend", to: "backend" },
  { from: "backend", to: "databases" },
  { from: "backend", to: "security" },
  { from: "backend", to: "devops" },
  { from: "databases", to: "devops" },
  { from: "ai", to: "backend" },
  { from: "security", to: "devops" },
  { from: "soft-skills", to: "languages" },
  { from: "soft-skills", to: "ai" },
  { from: "soft-skills", to: "security" },
];

export function buildSkillsTopology(
  lang: Lang,
  categories: readonly SkillCategory[],
  projects: readonly Project[],
): SkillsTopology {
  const nodes: TopologyNode[] = categories.map((cat) => {
    const id = cat.id as SkillDomainId;
    const meta = NODE_META[id];

    const connections = TOPOLOGY_EDGES.flatMap((edge) => {
      if (edge.from === id) return [edge.to];
      if (edge.to === id) return [edge.from];
      return [];
    });

    const evidence: TopologyProjectEvidence[] = [];
    for (const project of projects) {
      const pid = project.id as ProjectId;
      const matchedSkills = cat.items.filter((item) =>
        project.tech.includes(item),
      );
      if (matchedSkills.length > 0) {
        evidence.push({
          id: pid,
          title: project.title,
          category: project.category,
          url: `/${lang}/projects/${pid}/`,
          matchedSkills,
        });
      }
    }

    return {
      id,
      name: cat.name,
      description: cat.description ?? "",
      constellation: meta.constellation,
      alpha: meta.alpha,
      roleNote: cat.roleNote ?? "",
      x: meta.x,
      y: meta.y,
      items: cat.items,
      connections,
      projects: evidence,
    };
  });

  return {
    lang,
    nodes,
    edges: [...TOPOLOGY_EDGES],
  };
}
