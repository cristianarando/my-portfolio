import type { Passage } from "./corpus.ts";

export type Vector = readonly number[];
export type Candidate = { passage: Passage; score: number };
const stops = new Set(
  "a al an and as at como funciona works does do hace tiene tienen has have did he his what list publicado publicada publicados publicadas published sobre about con cual cuales cuando de del dia sera proximo donde el en entre es este for from fue how i in is it la las lo los me o of on or para por que se si sobre su sus the to un una usa usar use was were what when where which who why with y you construyo cristian arando diferencia diferencias comparar compare".split(
    " ",
  ),
);
export function tokens(text: string): string[] {
  return (
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).filter((word) => word.length >= 2 && !stops.has(word));
}

function index(passage: Passage) {
  const body = tokens(passage.text);
  const head = tokens([passage.title, ...passage.aliases].join(" "));
  const tf = new Map<string, number>();
  for (const [field, weight] of [
    [body, 1],
    [head, 2.4],
  ] as const)
    for (const term of field) tf.set(term, (tf.get(term) ?? 0) + weight);
  return { passage, tf, length: body.length + head.length };
}

export function lexicalRank(corpus: Passage[], question: string): Candidate[] {
  const original = [...new Set(tokens(question))];
  const categories =
    /^(?:skills?|habilidades?|competencias?|certifications?|certificacion(?:es)?|certificates?|certificados?|credenciales?|credentials?|projects?|proyectos?)$/;
  const specific = original.filter((word) => !categories.test(word));
  const query = specific.length ? specific : original;
  const rows = corpus.map(index);
  const avg =
    rows.reduce((sum, row) => sum + row.length, 0) / Math.max(rows.length, 1);
  const idf = new Map(
    query.map((term) => {
      const df = rows.filter((row) => row.tf.has(term)).length;
      return [term, Math.log(1 + (rows.length - df + 0.5) / (df + 0.5))];
    }),
  );
  return rows
    .map(({ passage, tf, length }) => ({
      passage,
      score: query.reduce((sum, term) => {
        const freq = tf.get(term) ?? 0;
        const norm = 1.2 * (0.25 + (0.75 * length) / Math.max(avg, 1));
        return sum + ((idf.get(term) ?? 0) * 2.2 * freq) / (freq + norm);
      }, 0),
    }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id),
    );
}

export function cosine(a: Vector, b: Vector): number {
  if (!a.length || a.length !== b.length) return -1;
  let aa = 0,
    bb = 0,
    ab = 0;
  for (let i = 0; i < a.length; i++) {
    aa += a[i] * a[i];
    bb += b[i] * b[i];
    ab += a[i] * b[i];
  }
  return aa > 0 && bb > 0 && Number.isFinite(ab) ? ab / Math.sqrt(aa * bb) : -1;
}

export function semanticRank(
  corpus: Passage[],
  vectors: Vector[],
  query: Vector,
  minimum = 0.6,
): Candidate[] {
  if (vectors.length !== corpus.length) return [];
  return corpus
    .map((passage, i) => ({ passage, score: cosine(vectors[i], query) }))
    .filter(({ score }) => score >= minimum)
    .sort(
      (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id),
    );
}

export function fuse(lists: Candidate[][], offset = 30): Candidate[] {
  const byId = new Map<string, Candidate>();
  for (const list of lists) {
    const seen = new Set<string>();
    list.slice(0, 12).forEach(({ passage }, i) => {
      if (seen.has(passage.id)) return;
      seen.add(passage.id);
      byId.set(passage.id, {
        passage,
        score: (byId.get(passage.id)?.score ?? 0) + 1 / (offset + i + 1),
      });
    });
  }
  return [...byId.values()].sort(
    (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id),
  );
}

/** Keep an explicitly named project represented before using the remaining slots. */
export function isPrivateProfileQuestion(question: string) {
  const plain = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return /\b(?:tarifa por hora|hourly rate|current salary|sueldo actual|salario actual|home address|direccion de (?:casa|domicilio)|disponible manana|available tomorrow|private (?:phone|email)|telefono privado)\b/.test(
    plain,
  );
}

export function pickEvidence(
  ranked: Candidate[],
  question: string,
  limit = 5,
): Passage[] {
  if (isPrivateProfileQuestion(question)) return [];
  const seen = new Set<string>();
  const picks: Passage[] = [];
  const counts = new Map<string, number>();
  const admit = (p: Passage) => {
    if (
      picks.length >= limit ||
      seen.has(p.id) ||
      (counts.get(p.entity) ?? 0) >= 2
    )
      return;
    picks.push(p);
    seen.add(p.id);
    counts.set(p.entity, (counts.get(p.entity) ?? 0) + 1);
  };
  const mentioned = mentionedProjects(
    ranked.map((x) => x.passage),
    question,
  );
  for (const { passage } of ranked) {
    if (mentioned.delete(passage.entity)) admit(passage);
  }
  ranked.slice(0, 8).forEach(({ passage }) => admit(passage));
  return picks;
}

export function mentionedProjects(corpus: Passage[], question: string) {
  const normalized =
    " " + (question.toLowerCase().match(/[a-z0-9]+/g) ?? []).join(" ") + " ";
  return new Set(
    corpus
      .filter((p) => p.kind === "project" && p.entity !== "project-catalog")
      .map((p) => p.entity)
      .filter((id) => {
        const names: Record<string, string[]> = {
          "kerr-spacetime-workstation": ["kerr"],
          "crowdsafe-physics": ["crowdsafe"],
          "reservation-microsystem": ["reservation microsystem"],
          "inside-link": ["inside link", "insidelink"],
          fluenttube: ["fluenttube"],
          microstore: ["microstore", "blueshift"],
        };
        return (names[id] ?? [id.replaceAll("-", " ")]).some((name) =>
          normalized.includes(" " + name + " "),
        );
      }),
  );
}

/** Route explicit inventory queries; leave ambiguous, multi-topic questions open. */
export function evidenceScope(corpus: Passage[], question: string) {
  const named = mentionedProjects(corpus, question);
  const plain = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const kinds = [
    [
      "credential",
      /\b(certificacion(?:es)?|certifications?|certificates?|certificados?|credenciales?|credentials?|badges?|insignias?)\b/,
    ],
    ["skill", /\b(skills?|habilidades?|competencias?)\b/],
    [
      "experience",
      /\b(experience|experiencia|internships?|pasantia|freelance|practicas profesionales)\b/,
    ],
    [
      "education",
      /\b(education|estudios|estudio|formacion|degrees?|universidad|university|graduat\w*|diplomado)\b/,
    ],
    [
      "language",
      /\b(nivel (?:de )?ingles|nivel (?:de )?espanol|english level|english proficiency|idiomas|native language|native spanish speaker|native english speaker|idioma nativo)\b/,
    ],
    [
      "article",
      /\b(blog|articles?|articulos?|essays?|ensayos?|wrote|escribio)\b/,
    ],
    [
      "project",
      /\b(?:lista de proyectos|que proyectos|which projects|what projects|list (?:his )?projects)\b/,
    ],
    ["uses", /\b(workspace|hardware|laptop|setup|portatil|computadora)\b/],
  ] as const;
  const matching = kinds
    .filter(([, pattern]) => pattern.test(plain))
    .map(([kind]) => kind);
  if (named.size)
    return (p: Passage) =>
      named.has(p.entity) || (matching.length === 1 && p.kind === matching[0]);
  if (matching.length === 1) return (p: Passage) => p.kind === matching[0];
  return (_p: Passage) => true;
}
