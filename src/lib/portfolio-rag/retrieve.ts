import type { Kind, Locale, Passage } from "./corpus.ts";
import { technicalSkills } from "../../data/skills.ts";

export type Vector = readonly number[];
export type Candidate = { passage: Passage; score: number };
export type ConversationTurn = {
  question: string;
  answer?: string;
  entities?: string[];
};

export type IndexedRow = {
  passage: Passage;
  tf: Map<string, number>;
  length: number;
};

export type LexicalIndex = {
  locale: Locale;
  rows: IndexedRow[];
  avg: number;
  df: Map<string, number>;
};

const stops = new Set(
  (
    "a al an and are as at be by can did do does for from had has have he his how i in is it its list lists me my of on or our she that the their them there they this to use used uses was were what when where which who why will with work worked working works you your " +
    "como cual cuales cuando de del dia donde el en entre es esa ese eso esta este fue funciona funcionan funcionar hace hacen hacer hay la las lista lo los mas me mi o para pero por que se si sin sobre su sus te tiene tienen tu un una unas uno unos usa usar y ya " +
    "aber als am an auch auf aus bei bin bis das dass dein dem den der des die dies doch du ein eine einem einen einer eines er es euer fur funktioniert funktionieren gibt hat habe haben ich ihr ihre im in ist liste mit nach nicht noch nur oder seid sein seine sich sie sind so uber um und uns unter von vor war was weise welche welcher welches wenn wer wie wir wird zu zum zur nutzt nutzen " +
    "без бы в во вы да для до его ее если есть еще же за и из или имеет им их к как какие какой какую каких ко кто ли либо меня мне может мы на над не нет ни но о об однако он она они оно от по под при про работает работают с со список так также такой там те тем то того тоже только ты у уже хотя что чтобы эта эти это этот я использует " +
    "これ それ あれ この その あの どれ ここ そこ あそこ です ます した する いる ある なる できる こと もの ため について として から まで より など どの どこ だれ なに なん いつ なぜ どう 動く 動きます 一覧 リスト あります " +
    "cristian arando published publicado publicada publicados publicadas construir construyo diferencia diferencias comparar compare"
  ).split(" "),
);

const wordSegmenters = new Map<Locale, Intl.Segmenter>();
function wordSegmenterFor(locale: Locale) {
  let segmenter = wordSegmenters.get(locale);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: "word" });
    wordSegmenters.set(locale, segmenter);
  }
  return segmenter;
}

export function normalizeLatin(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase();
}

const cjkPattern = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const singleKanaParticle = /^[ぁ-ん]$/u;

export function tokens(text: string, locale: Locale = "en"): string[] {
  const normalized = normalizeLatin(text);
  const out: string[] = [];
  for (const seg of wordSegmenterFor(locale).segment(normalized)) {
    if (!seg.isWordLike) continue;
    const word = seg.segment.trim();
    if (!word) continue;
    if (cjkPattern.test(word)) {
      if (!singleKanaParticle.test(word) && !stops.has(word)) out.push(word);
      continue;
    }
    if (word.length >= 2 && !stops.has(word)) {
      out.push(word);
    }
  }
  return out;
}

function indexPassage(passage: Passage, locale: Locale): IndexedRow {
  const body = tokens(passage.text, locale);
  const head = tokens([passage.title, ...passage.aliases].join(" "), locale);
  const tf = new Map<string, number>();
  for (const [field, weight] of [
    [body, 1],
    [head, 2.4],
  ] as const) {
    for (const term of field) tf.set(term, (tf.get(term) ?? 0) + weight);
  }
  return { passage, tf, length: body.length + head.length };
}

export function buildLexicalIndex(
  corpus: Passage[],
  locale: Locale = corpus[0]?.locale ?? "en",
): LexicalIndex {
  const rows = corpus.map((p) => indexPassage(p, locale));
  const avg =
    rows.reduce((sum, row) => sum + row.length, 0) / Math.max(rows.length, 1);
  const df = new Map<string, number>();
  for (const row of rows) {
    for (const term of row.tf.keys()) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  return { locale, rows, avg, df };
}

const intentRules: readonly [Kind, RegExp][] = [
  [
    "credential",
    /(?:\b(?:certificaci[oó]n(?:es)?|certifications?|certificates?|certificados?|credenciales?|credentials?|badges?|insignias?|zertifikate?|nachweise?)\b|сертификат|квалификац|資格|認定)/i,
  ],
  [
    "skill",
    /(?:\b(?:skills?|habilidades?|competencias?|fahigkeiten|kenntnisse)\b|навык|умения|スキル|技術スタック)/i,
  ],
  [
    "experience",
    /(?:\b(?:experience|experiencia|qhanasoft|dtic|mercosur|pymes|freiberuflich|freiberufler|internships?|pasantia|freelance|praktikum|berufserfahrung|practicas profesionales|current (?:role|job)|trabajo actual|trabajas? actualmente|aktuelle tatigkeit)\b|опыт(?:\s+работы)?|текущая работа|стажировк|фриланс|職歴|現在の仕事|フリーランス|インターン)/i,
  ],
  [
    "education",
    /(?:\b(?:education|academic\w*|estudios|estudio|academica|formacion|degrees?|universidad|university|graduat\w*|diplomado|bildung|akademisch\w*|studium|hochschule|abschluss)\b|образован|университет|диплом|学歴|大学|学位)/i,
  ],
  [
    "language",
    /(?:\b(?:b2|c1|nivel (?:de )?ingles|nivel (?:de )?espanol|english level|english proficiency|idiomas|native language|native spanish speaker|native english speaker|idioma nativo|englisch\w*|sprachkenntnisse|muttersprache)\b|уровень\s+английского|родной\s+язык|язык(?:и|ами)?|英語レベル|語学|母国語)/i,
  ],
  [
    "article",
    /(?:\b(?:blog|articles?|articulos?|essays?|ensayos?|wrote|escribio|artikel|aufsatz|schrieb)\b|стать|блог|эссе|написал|記事|ブログ|エッセイ)/i,
  ],
  [
    "book",
    /(?:\b(?:books?|bookshelf|reading\s*(?:list|tastes?|habits?|preferences?)?|reads?|libros?|gustos\s+de\s+lectura|lecturas?|leer|biblioteca|bucher|buch|leseliste|lesen|liest)\b|книг|библиотек|чтени|читать|люблю?\s*читать|本棚|読書|蔵書|読む)/i,
  ],
  [
    "project",
    /(?:\b(?:projects?|proyectos?|projekte?|portfolio)\b|проект|портфолио|プロジェクト)/i,
  ],
  [
    "uses",
    /(?:\b(?:workspace|hardware|laptop|setup|portatil|computadora|arbeitsplatz|rechner|werkzeuge)\b|ноутбук|оборудован|инструмент|使用ツール|開発環境|パソコン|ノートPC)/i,
  ],
  [
    "about",
    /(?:\b(?:background|bio|biography|about\s+(?:him|cristian)|who\s+is\s+(?:he|cristian)|profile|trayectoria|biografia|perfil|quien\s+es|sobre\s+(?:el|cristian)|werdegang|uber\s+(?:ihn|cristian)|wer\s+ist)\b|о\s+себе|биографи|кто\s+он|кто\s+такой|経歴|プロフィール)/i,
  ],
  [
    "contact",
    /(?:\b(?:linkedin|github|twitter|x\.com|e-?mail|correo(?:\s+electronico)?|gmail|cv|resume|curriculum(?:\s+vitae)?|hoja\s+de\s+vida|lebenslauf|contact(?:o|ar)?|kontakt|reach\s+out|social\s*(?:links?|media|profiles?)?|redes(?:\s+sociales)?|links?\s*hub|enlaces?)\b|почта|резюме|контакт|линкедин|гитхаб|メール|履歴書|連絡|リンクトイン|ギットハブ)/i,
  ],
  [
    "profile",
    /(?:\b(?:favou?rite|favorit[oa]s?|lieblings\w*|movies?|films?|peliculas?|cinema|cine|interstellar|video\s*games?|gaming|videojuegos?|juegos?|horror|survival\s+horror|terror|weakness(?:es)?|debilidad(?:es)?|schwache\w*|strengths?|fortalezas?|starken|overthinking|pensar\s+demasiado|grubeln|personality|personalidad|traits?|dostoy?evsk[iy]|dostoievski|dosto|cosmic|cosmos|universe|universo|space\s+theme|black\s+holes?|agujeros\s+negros|exoplanets?|exoplanetas|wormholes?|agujeros\s+de\s+gusano|constellations?|constelaciones|lagrange|portfolio\s+design|diseno\s+del\s+portafolio|hobbies|pasatiempos|free\s+time|tiempo\s+libre|fun\s+facts?|datos\s+curiosos|interests?|intereses)\b|любим\w*|фильм|игр|ужас|слабост|сильн\w*\s+сторон|передумыв|достоевск|вселенн|космос|черн\w+\s+дыр|созвезди|лагранж|хобби|好き|映画|ゲーム|ホラー|弱点|強み|性格|ドストエフスキー|宇宙|ブラックホール|星座|ラグランジュ|趣味)/i,
  ],
];

const catalogPattern =
  /(?:\b(?:lista de proyectos|que proyectos|ultimos\s+(?:\d+\s+)?proyectos|proyectos\s+recientes|which projects|what projects|latest\s+(?:\d+\s+)?projects|recent\s+projects|list (?:his )?projects|welche projekte|neuesten?\s+(?:\d+\s+)?projekte|tiene certificaciones|has (?:he )?certifications|which.*credentials|que credenciales|que habilidades|which.*skills|que libros|which books|what books|what do you.*read|gustos de lectura)\b|какие проекты|последн\w+\s+(?:\d+\s+)?проект\w*|что ты любишь читать|какие сертификаты|список проектов|最新\D*プロジェクト|プロジェクト一覧|資格一覧)/i;

export function intentKinds(question: string): {
  kinds: Set<Kind>;
  isCatalogQuery: boolean;
} {
  const plain = normalizeLatin(question);
  const kinds = new Set<Kind>();
  for (const [kind, pattern] of intentRules) {
    if (pattern.test(plain) || pattern.test(question)) kinds.add(kind);
  }
  const isCatalogQuery =
    catalogPattern.test(plain) || catalogPattern.test(question);
  return { kinds, isCatalogQuery };
}

const categoryFilterTokens =
  /^(?:skills?|habilidades?|competencias?|fahigkeiten|навыки|スキル|certifications?|certificaciones?|certificates?|certificados?|credenciales?|credentials?|zertifikate?|сертификаты|資格|projects?|proyectos?|projekte?|проекты|プロジェクト)$/i;

export function lexicalRank(
  corpusOrIndex: Passage[] | LexicalIndex,
  question: string,
  locale?: Locale,
): Candidate[] {
  const idx = Array.isArray(corpusOrIndex)
    ? buildLexicalIndex(
        corpusOrIndex,
        locale ?? corpusOrIndex[0]?.locale ?? "en",
      )
    : corpusOrIndex;
  const effectiveLocale = locale ?? idx.locale;
  const original = [...new Set(tokens(question, effectiveLocale))];
  const specific = original.filter((word) => !categoryFilterTokens.test(word));
  const querySet = new Set(specific.length ? specific : original);
  const mentioned = mentionedProjects(
    idx.rows.map((row) => row.passage),
    question,
  );
  for (const id of mentioned) {
    const primary = projectNameAliases[id]?.[0] ?? id.replaceAll("-", " ");
    for (const part of primary.split(/\s+/)) {
      if (part.length >= 2) querySet.add(part);
    }
  }
  if (/\bnode\.?js\b/i.test(question)) querySet.add("backend");
  const { kinds, isCatalogQuery } = intentKinds(question);
  if (kinds.has("skill")) querySet.add("skills");
  const query = [...querySet];
  if (!query.length) return [];

  const nDocs = idx.rows.length;
  const idf = new Map(
    query.map((term) => {
      const df = idx.df.get(term) ?? 0;
      return [term, Math.log(1 + (nDocs - df + 0.5) / (df + 0.5))];
    }),
  );

  return idx.rows
    .map(({ passage, tf, length }) => {
      let matchedTerms = 0;
      let maxFreq = 0;
      const bm25 = query.reduce((sum, term) => {
        const freq = tf.get(term) ?? 0;
        if (freq === 0) return sum;
        matchedTerms++;
        if (freq > maxFreq) maxFreq = freq;
        const norm = 1.2 * (0.25 + (0.75 * length) / Math.max(idx.avg, 1));
        return sum + ((idf.get(term) ?? 0) * 2.2 * freq) / (freq + norm);
      }, 0);
      if (bm25 <= 0) return { passage, score: 0 };
      if (
        passage.kind === "article" &&
        query.length >= 2 &&
        matchedTerms === 1 &&
        maxFreq <= 1
      ) {
        return { passage, score: 0 };
      }
      let multiplier = 1;
      if (kinds.has(passage.kind)) multiplier *= 1.45;
      if (
        kinds.has("skill") &&
        passage.kind === "skill" &&
        passage.entity !== "skill-catalog"
      ) {
        multiplier *= 2.5;
      }
      if (kinds.has("about") && !kinds.has("article")) {
        if (
          passage.kind === "about" ||
          passage.kind === "experience" ||
          passage.kind === "education"
        ) {
          multiplier *= 1.25;
        } else if (passage.kind === "article") {
          multiplier *= 0.72;
        }
      }
      if (
        isCatalogQuery &&
        kinds.has(passage.kind) &&
        (passage.entity.endsWith("-catalog") || passage.entity === "bookshelf")
      ) {
        multiplier *= 2.0;
      }
      return { passage, score: bm25 * multiplier };
    })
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
  minimum = 0.42,
): Candidate[] {
  if (vectors.length !== corpus.length) return [];
  return corpus
    .map((passage, i) => ({ passage, score: cosine(vectors[i], query) }))
    .filter(({ score }) => score >= minimum)
    .sort(
      (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id),
    );
}

export function fuse(
  lists: Candidate[][],
  offset = 30,
  question = "",
): Candidate[] {
  const { kinds, isCatalogQuery } = question
    ? intentKinds(question)
    : { kinds: new Set<Kind>(), isCatalogQuery: false };
  const byId = new Map<string, Candidate>();
  for (const list of lists) {
    const seen = new Set<string>();
    list.slice(0, 14).forEach(({ passage }, i) => {
      if (seen.has(passage.id)) return;
      seen.add(passage.id);
      let boost = 1;
      if (kinds.has(passage.kind)) boost *= 1.15;
      if (kinds.has("about") && !kinds.has("article")) {
        if (
          passage.kind === "about" ||
          passage.kind === "experience" ||
          passage.kind === "education"
        ) {
          boost *= 1.25;
        } else if (passage.kind === "article") {
          boost *= 0.72;
        }
      }
      if (
        isCatalogQuery &&
        (passage.entity.endsWith("-catalog") || passage.entity === "bookshelf")
      ) {
        boost *= 1.15;
      }
      byId.set(passage.id, {
        passage,
        score:
          (byId.get(passage.id)?.score ?? 0) + (1 / (offset + i + 1)) * boost,
      });
    });
  }
  return [...byId.values()].sort(
    (a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id),
  );
}

export function isPrivateProfileQuestion(question: string) {
  const plain = normalizeLatin(question);
  return (
    /\b(?:tarifa por hora|hourly rate|stundensatz|current salary|sueldo actual|salario actual|gehalt|home address|direccion de (?:casa|domicilio)|privatadresse|wohnadresse|disponible manana|available tomorrow|morgen verfugbar|private (?:phone|email)|telefono privado)\b/.test(
      plain,
    ) ||
    /(?:почасовая\s+ставка|текущая\s+зарплата|домашний\s+адрес|личный\s+телефон|свободен\s+завтра)/i.test(
      plain,
    ) ||
    /(?:時給|現在の年収|現在の給与|自宅の住所|個人電話番号|明日.*空い)/.test(
      question,
    )
  );
}

const projectNameAliases: Record<string, string[]> = {
  "kerr-spacetime-workstation": ["kerr", "kerr spacetime"],
  "crowdsafe-physics": ["crowdsafe", "crowd safe"],
  "reservation-microsystem": ["reservation microsystem", "reservas app"],
  "inside-link": ["inside link", "insidelink"],
  fluenttube: ["fluenttube", "fluentube", "fluent tube"],
  microstore: ["microstore", "micro store", "blueshift"],
  "onelink-saas": ["onelink saas", "onelink", "one link"],
  "explora-bolivia": ["explora bolivia"],
  "maxi-basquet": ["maxi basquet", "maxibasquet"],
  "long-old-live": ["long old live", "longoldlive"],
};

function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let diffs = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i] && ++diffs > 1) return false;
    }
    return true;
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      j++;
    }
  }
  return true;
}

export function mentionedProjects(corpus: Passage[], question: string) {
  const latinTokens = normalizeLatin(question).match(/[a-z0-9]+/g) ?? [];
  const normalized = " " + latinTokens.join(" ") + " ";
  return new Set(
    corpus
      .filter((p) => p.kind === "project" && p.entity !== "project-catalog")
      .map((p) => p.entity)
      .filter((id) => {
        const aliases = projectNameAliases[id] ?? [id.replaceAll("-", " ")];
        return aliases.some(
          (name) =>
            normalized.includes(" " + name + " ") ||
            (!name.includes(" ") &&
              name.length >= 7 &&
              latinTokens.some(
                (tok) => tok.length >= 7 && withinOneEdit(tok, name),
              )),
        );
      }),
  );
}

const smallTalkLatin =
  /^(?:(?:hi|hey|hello|yo|hola|buen(?:os|as)\s+(?:dias|tardes|noches)|hallo|moin|guten\s+(?:tag|morgen|abend)|servus)(?:\s+(?:there|twin|bot|amigo))?|good\s+(?:morning|afternoon|evening)|nice\s+to\s+meet\s+you)[\s!.,?]*$|^(?:(?:hi|hey|hello|hola|hallo)[\s,!]+)?(?:how\s+(?:are\s+you|is\s+it\s+going)|what'?s\s+up|who\s+(?:are|r)\s+you|what\s+(?:are|r)\s+you|tell\s+me\s+about\s+yourself|what\s+can\s+you\s+(?:do|help\s+with)|how\s+(?:do|can)\s+you\s+(?:work|help)|como\s+estas|que\s+tal|quien\s+eres|que\s+eres|que\s+puedes\s+hacer|wie\s+geht\s+es(?:\s+dir)?|wer\s+bist\s+du|was\s+kannst\s+du(?:\s+tun)?|thanks?(?:\s+a\s+lot)?|thank\s+you(?:\s+very\s+much)?|thx|ty|(?:muchas\s+)?gracias|(?:vielen\s+)?dank(?:e)?|bye|goodbye|see\s+you|adios|chao|hasta\s+luego|tschuss)[\s!.,?]*$/i;
const smallTalkNonLatin =
  /(?:привет|здравствуй|как\s+дела|кто\s+ты|что\s+ты\s+умеешь|спасибо|пока|こんにちは|こんばんは|おはよう|ありがとう|あなたは誰|何ができますか|元気ですか)/i;

const memoryRecallPattern =
  /(?:\b(?:do you remember|remember what|what did you (?:say|reply)|first message|earlier message|last message|recuerdas|te acuerdas|primer mensaje|que me respondiste|erinnerst|erste nachricht)\b|помнишь|первое сообщение|覚えて|最初のメッセージ)/i;

export function isSmallTalkOrMeta(question: string): boolean {
  const { kinds } = intentKinds(question);
  if (kinds.size > 0) return false;
  const plain = normalizeLatin(question)
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain ? plain.split(/\s+/) : [];
  if (
    words.length <= 18 &&
    (memoryRecallPattern.test(plain) || memoryRecallPattern.test(question))
  ) {
    return true;
  }
  if (words.length > 8) return false;
  if (
    /(?:\bcristian\b|\barando\b|кристиан|クリスティアン)/i.test(
      plain + " " + question,
    )
  ) {
    return false;
  }
  return smallTalkLatin.test(plain) || smallTalkNonLatin.test(question);
}

const followUpCueLatin =
  /\b(?:it|its|that|this|they|their|there|them|same|open\s*source|source\s*code|repo|repository|live\s*demo|tech\s*stack|stack|architecture|tradeoffs?|eso|ese|esa|ahi|su|sus|codigo\s*abierto|repositorio|arquitectura|es|das|dort|dieses|quellcode|architektur|его|ее|это|этом|там|исходный\s*код|стек|архитектур\w*)\b/i;
const followUpCueCjk =
  /(?:これ|それ|その|あれ|そこ|ソースコード|オープンソース|リポジトリ|デモ|技術スタック|アーキテクチャ)/;

export function resolveFollowUp(
  question: string,
  history: readonly ConversationTurn[],
  corpus: Passage[],
  locale: Locale,
): { retrievalQuery: string; carriedEntities: Set<string> } {
  if (!history.length || isPrivateProfileQuestion(question)) {
    return { retrievalQuery: question, carriedEntities: new Set() };
  }
  if (isSmallTalkOrMeta(question)) {
    return { retrievalQuery: question, carriedEntities: new Set() };
  }
  const explicit = mentionedProjects(corpus, question);
  if (explicit.size > 0) {
    return { retrievalQuery: question, carriedEntities: new Set() };
  }
  const plain = normalizeLatin(question);
  const { kinds } = intentKinds(question);
  const hasCue = followUpCueLatin.test(plain) || followUpCueCjk.test(question);
  const mentionsOwner =
    /(?:\bcristian\b|\barando\b|кристиан|クリスティアン)/i.test(
      plain + " " + question,
    );
  if (mentionsOwner && !hasCue) {
    return { retrievalQuery: question, carriedEntities: new Set() };
  }
  const isVeryShort = tokens(question, locale).length <= 3 && kinds.size === 0;
  if (!hasCue && !isVeryShort) {
    return { retrievalQuery: question, carriedEntities: new Set() };
  }

  const knownEntities = new Set(corpus.map((p) => p.entity));
  const lastTurn = history[history.length - 1];
  const carried = new Set<string>();
  for (const entity of lastTurn.entities ?? []) {
    if (knownEntities.has(entity)) {
      carried.add(entity);
      if (carried.size >= 2) break;
    }
  }
  if (!carried.size && lastTurn.question) {
    for (const id of mentionedProjects(corpus, lastTurn.question)) {
      carried.add(id);
      if (carried.size >= 2) break;
    }
  }
  if (!carried.size) {
    return { retrievalQuery: question, carriedEntities: carried };
  }
  const titles = [...carried]
    .map((id) => corpus.find((p) => p.entity === id)?.title)
    .filter((t): t is string => Boolean(t));
  return {
    retrievalQuery: titles.length
      ? `${question} (${titles.join(", ")})`
      : question,
    carriedEntities: carried,
  };
}

// Padding preserves word boundaries for Git vs GitLab and Java vs JavaScript.
function termSequence(text: string) {
  return ` ${tokens(text).join(" ")} `;
}

const technologyNames = Object.values(technicalSkills).flat().map(termSequence);

/** Soft-boosted selection: keep explicitly named or carried entities represented alongside top hits. */
export function pickEvidence(
  ranked: Candidate[],
  question: string,
  limit = 5,
  boostEntities?: ReadonlySet<string>,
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
    ) {
      return;
    }
    picks.push(p);
    seen.add(p.id);
    counts.set(p.entity, (counts.get(p.entity) ?? 0) + 1);
  };
  const mentioned = mentionedProjects(
    ranked.map((x) => x.passage),
    question,
  );
  const { kinds, isCatalogQuery } = intentKinds(question);
  const plain = normalizeLatin(question);
  if (
    !mentioned.size &&
    !kinds.has("project") &&
    !kinds.has("credential") &&
    !kinds.has("contact") &&
    /programming languages?|lenguajes? de programacion|programmiersprachen?|язык\S* программирования|プログラミング言語/.test(
      plain,
    )
  ) {
    const programming = ranked.find(
      ({ passage }) => passage.entity === "skill-languages",
    );
    if (programming) return [programming.passage];
  }
  // Only language records support claims about spoken languages.
  if (
    !mentioned.size &&
    !kinds.has("contact") &&
    !kinds.has("project") &&
    /(?:\b(?:speak\w*|habla\w*|sprich\w*|idiomas|spoken languages|sprachkenntnisse)\b|говорит|владеет|разговорные языки|語を?話|語が話|話せ)/i.test(
      plain,
    ) &&
    /(?:\b(?:japanese|japones|japanisch|russian|ruso|russisch|german|aleman|deutsch|idiomas|languages|sprachkenntnisse)\b|японск|немецк|русск|разговорные языки|日本語|ドイツ語|ロシア語|話せる言語)/i.test(
      plain,
    )
  ) {
    return ranked
      .filter(({ passage }) => passage.kind === "language")
      .map(({ passage }) => passage)
      .slice(0, limit);
  }
  if (
    !mentioned.size &&
    !kinds.has("credential") &&
    !kinds.has("project") &&
    !kinds.has("article")
  ) {
    const skills = ranked.filter(
      ({ passage }) =>
        passage.kind === "skill" && passage.entity !== "skill-catalog",
    );
    if (
      /\bnode\.?js\b/i.test(plain) &&
      (kinds.has("experience") ||
        kinds.has("skill") ||
        /direct|direkt|直接|напрямую/.test(plain))
    ) {
      const backend = skills.find(
        ({ passage }) => passage.entity === "skill-backend",
      );
      if (backend) return [backend.passage];
    }
    if (kinds.size === 1 && kinds.has("skill")) {
      for (const { passage } of skills) admit(passage);
      if (picks.length) return picks;
      const catalog = ranked.find(
        ({ passage }) => passage.entity === "skill-catalog",
      );
      if (catalog) return [catalog.passage];
    }
  }
  // A language course and an independently issued certificate have different sources.
  if (!mentioned.size) {
    const cambridge = /\bcambridge\b|кембридж|ケンブリッジ/i.test(plain);
    const efSet = /\bef\s*set\b/i.test(plain);
    if (cambridge || efSet) {
      for (const { passage } of ranked) {
        if (
          (cambridge && passage.entity === "cambridge") ||
          (efSet && passage.entity === "efset-b2")
        )
          admit(passage);
      }
      if (picks.length) return picks;
    }
    if (
      kinds.size === 1 &&
      kinds.has("education") &&
      /\b(?:universit\w*|universidad|umss|degrees?)\b|университет|大学/i.test(
        plain,
      )
    ) {
      for (const { passage } of ranked) {
        if (passage.kind === "education" && passage.entity.startsWith("umss-"))
          admit(passage);
      }
      if (picks.length) return picks;
    }
  }
  if (kinds.size === 1 && kinds.has("language") && !mentioned.size) {
    for (const { passage } of ranked) {
      if (passage.kind === "language") admit(passage);
    }
    if (picks.length) return picks;
  }
  if (kinds.size === 1 && kinds.has("experience") && !mentioned.size) {
    const namedRoles = ranked.filter(
      ({ passage }) =>
        passage.kind === "experience" &&
        passage.entity !== "experience-catalog" &&
        passage.aliases.some((alias) => plain.includes(normalizeLatin(alias))),
    );
    if (namedRoles.length) {
      for (const { passage } of namedRoles) admit(passage);
      return picks;
    }
    // Keep examples using a named technology ahead of the general work history.
    const query = termSequence(question);
    const requested = technologyNames.filter((name) => query.includes(name));
    if (requested.length) {
      for (const kind of ["experience", "skill", "project"]) {
        for (const { passage } of ranked) {
          if (
            passage.kind !== kind ||
            (kind === "project" && !passage.id.endsWith(":overview"))
          )
            continue;
          const text = termSequence(passage.text);
          if (requested.some((name) => text.includes(name))) admit(passage);
        }
      }
      if (picks.length) return picks;
    }
  }
  const hasNonProjectIntent = [...kinds].some((k) => k !== "project");
  const strictEntities =
    mentioned.size > 0 && !isCatalogQuery && !hasNonProjectIntent
      ? new Set(mentioned)
      : null;
  for (const { passage } of ranked) {
    if (mentioned.delete(passage.entity)) admit(passage);
  }
  if (strictEntities) {
    for (const { passage } of ranked) {
      if (strictEntities.has(passage.entity)) admit(passage);
    }
    return picks;
  }
  if (boostEntities?.size) {
    let boostedCount = 0;
    for (const { passage } of ranked) {
      if (boostEntities.has(passage.entity)) {
        admit(passage);
        boostedCount++;
        if (boostedCount >= 2) break;
      }
    }
  }
  ranked.slice(0, 12).forEach(({ passage }) => admit(passage));
  return picks;
}

/** Retained for compatibility; intent boosting now happens inside lexicalRank and fuse instead of hard exclusion. */
export function evidenceScope(_corpus: Passage[], _question: string) {
  return (_p: Passage) => true;
}
