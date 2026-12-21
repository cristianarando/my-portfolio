import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { canonicalCorpus } from "../src/lib/portfolio-rag/corpus.ts";
import * as chatState from "../src/scripts/chat-state.ts";
import { chat as enChat } from "../src/i18n/locales/en/chat.ts";

const CHAT_SCRIPT_SOURCE = ts
  .transpileModule(readFileSync("src/scripts/portfolio-chat.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  })
  .outputText.replace(/^import[\s\S]*?from ["'][^"']+["'];\s*/gm, "")
  .replace(
    /export function initPortfolioChat\(/,
    "function initPortfolioChat(",
  );

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

function mountChat({
  locale = "en",
  avatarSrc = "/_astro/twin.webp",
  mobile = false,
  contextPrompts = [],
  storage = createMemoryStorage(),
  fetchImpl = async () => {
    throw new Error("Unexpected fetch");
  },
} = {}) {
  const contextHtml = contextPrompts.length
    ? `<div data-chat-context>${contextPrompts
        .map(
          (q) => `<button type="button" data-chat-example="${q}">${q}</button>`,
        )
        .join("")}</div>`
    : "";
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <section data-portfolio-chat data-locale="${locale}" data-avatar-src="${avatarSrc}" data-chat-copy="">
        <button type="button" data-chat-open aria-expanded="false">Open</button>
        <dialog data-chat-dialog>
          <button type="button" data-chat-clear>Clear</button>
          <button type="button" data-chat-expand aria-pressed="false">Expand</button>
          <button type="button" data-chat-close>Close</button>
          <div data-chat-history>
            ${contextHtml}
            <div data-chat-examples>
              <button type="button" data-chat-example="How does FluentTube work?">Example</button>
            </div>
            <div data-chat-messages></div>
          </div>
          <p data-chat-status></p>
          <p data-chat-timer></p>
          <form data-chat-form>
            <input data-chat-input type="text" />
            <button type="submit" data-chat-send>Send</button>
          </form>
        </dialog>
      </section>
    </body></html>`,
    {
      url: "https://portfolio.test/en/",
      runScripts: "outside-only",
      pretendToBeVisual: true,
    },
  );

  const w = dom.window;
  const root = w.document.querySelector("[data-portfolio-chat]");
  root.dataset.chatCopy = JSON.stringify(enChat);

  const dialog = w.document.querySelector("[data-chat-dialog]");
  dialog.open = false;
  dialog.show = function () {
    this.open = true;
  };
  dialog.showModal = function () {
    throw new Error("Chat must stay non-modal via dialog.show()");
  };
  dialog.close = function () {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  w.matchMedia = (query) => ({
    matches: mobile
      ? query.includes("max-width: 63.99rem")
      : query.includes("min-width: 64rem") || query.includes("pointer: fine"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });
  for (const el of [
    w.document.querySelector("[data-chat-close]"),
    w.document.querySelector("[data-chat-input]"),
    w.document.querySelector("[data-chat-open]"),
  ]) {
    el.focus = () => {};
  }

  let dispose = () => {};
  Object.defineProperty(w, "sessionStorage", {
    value: storage,
    configurable: true,
  });
  w.AbortSignal.any = (signals) =>
    signals.find((s) => s?.aborted) ??
    signals[0] ??
    new w.AbortController().signal;
  w.AbortSignal.timeout = () => new w.AbortController().signal;
  Object.assign(w, chatState, {
    fetch: (url, init) => fetchImpl(url, { ...init, signal: undefined }),
    onPageLoad(setup) {
      const controller = new w.AbortController();
      const cleanup = setup(controller.signal);
      dispose = () => {
        controller.abort();
        cleanup?.();
      };
    },
  });

  w.eval(`${CHAT_SCRIPT_SOURCE}\ninitPortfolioChat();`);

  return {
    w,
    doc: w.document,
    dialog,
    openButton: w.document.querySelector("[data-chat-open]"),
    clearButton: w.document.querySelector("[data-chat-clear]"),
    input: w.document.querySelector("[data-chat-input]"),
    form: w.document.querySelector("[data-chat-form]"),
    messages: w.document.querySelector("[data-chat-messages]"),
    cleanup() {
      dispose();
      w.close();
    },
  };
}

test("chat UI renders clean prose, twin avatar, and discreet deduplicated chips without [1]/[2] markers", async () => {
  const payload = {
    mode: "hybrid-rag",
    status: "answered",
    corpus: "en:v1",
    reply:
      "I built FluentTube to make local-first English practice easy.\n\nEarlier I also completed a Full Stack internship at DTIC.",
    claims: [
      {
        text: "Local speech practice app.",
        sourceId: "en:project:fluenttube:overview",
        quote: "Local speech practice app.",
      },
      {
        text: "Runs Whisper locally with WebGPU.",
        sourceId: "en:project:fluenttube:architecture",
        quote: "Runs Whisper locally with WebGPU.",
      },
      {
        text: "Full Stack Engineering Intern · DTIC.",
        sourceId: "en:experience:dtic",
        quote: "Full Stack Engineering Intern · DTIC.",
      },
    ],
    sources: [
      {
        id: "en:project:fluenttube:overview",
        entity: "fluenttube",
        title: "FluentTube AI",
        href: "/en/projects/fluenttube/",
        section: "Overview",
        links: { github: "https://github.com/cristianarando/fluenttube" },
        quote: "Local speech practice app.",
      },
      {
        id: "en:project:fluenttube:architecture",
        entity: "fluenttube",
        title: "FluentTube AI",
        href: "/en/projects/fluenttube/",
        section: "Architecture",
        links: { github: "https://github.com/cristianarando/fluenttube" },
        quote: "Runs Whisper locally with WebGPU.",
      },
      {
        id: "en:experience:dtic",
        entity: "dtic",
        title: "Experience",
        href: "/en/#experience-dtic",
        section: "DTIC Internship",
        quote: "Full Stack Engineering Intern · DTIC.",
      },
    ],
  };

  const view = mountChat({
    fetchImpl: async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  view.openButton.click();
  view.input.value = "How does FluentTube work?";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const bubbles = view.messages.querySelectorAll(".portfolio-chat__bubble");
  assert.equal(bubbles.length, 2);

  const assistantImg = view.messages.querySelector(
    ".portfolio-chat__row > img.portfolio-chat__row-avatar",
  );
  assert.ok(assistantImg);
  assert.equal(assistantImg.getAttribute("src"), "/_astro/twin.webp");
  assert.equal(assistantImg.getAttribute("alt"), "");
  assert.equal(assistantImg.getAttribute("width"), "24");
  assert.equal(assistantImg.getAttribute("height"), "24");

  const answerBubble = bubbles[1];
  assert.equal(answerBubble.querySelectorAll("p > a.badge").length, 0);
  const quotesDetails = answerBubble.querySelector(
    "details.portfolio-chat__quotes",
  );
  assert.ok(
    quotesDetails,
    "verified quotes accordion renders when claims exist",
  );
  assert.equal(quotesDetails.open, false, "quotes accordion starts collapsed");
  assert.match(
    quotesDetails.querySelector("summary")?.textContent ?? "",
    /3 · Inspect verified excerpts/,
  );
  assert.equal(
    quotesDetails.querySelectorAll("blockquote.portfolio-chat__quote").length,
    3,
  );
  assert.match(answerBubble.textContent, /local-first English practice/i);

  const internalChips = [
    ...answerBubble.querySelectorAll(
      "a.portfolio-chat__chip:not(.portfolio-chat__chip--ext)",
    ),
  ];
  assert.deepEqual(
    internalChips.map((a) => ({
      text: a.textContent,
      href: a.getAttribute("href"),
      hasIcon: Boolean(
        a.querySelector('svg.portfolio-chat__chip-icon[aria-hidden="true"]'),
      ),
    })),
    [
      {
        text: "FluentTube AI",
        href: "/en/projects/fluenttube/",
        hasIcon: true,
      },
      { text: "Experience", href: "/en/#experience-dtic", hasIcon: true },
    ],
  );
  assert.equal(
    answerBubble.querySelectorAll('a[target="_blank"]').length,
    1,
    "Repository external chip renders once per unique project URL",
  );

  view.cleanup();
});

test("chat UI deduplicates identical hrefs in fallback mode", async () => {
  const payload = {
    mode: "evidence",
    status: "matches",
    corpus: "en:v1",
    claims: [],
    sources: [
      {
        id: "en:book:notes",
        entity: "book-philosophy",
        title: "Bookshelf",
        href: "/en/bookshelf/",
        section: "Philosophy",
        quote: "Notes from Underground.",
      },
      {
        id: "en:book:fic",
        entity: "book-fiction",
        title: "Bookshelf",
        href: "/en/bookshelf/",
        section: "Fiction",
        quote: "Crime and Punishment.",
      },
      {
        id: "en:blog:shelf",
        entity: "article-shelf",
        title: "My Bookshelf",
        href: "/en/blog/my-bookshelf/",
        section: "Essay",
        quote: "Why I keep a public reading list.",
      },
    ],
  };

  const view = mountChat({
    fetchImpl: async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  view.openButton.click();
  view.input.value = "books";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const links = [
    ...view.messages.querySelectorAll("a.portfolio-chat__chip"),
  ].map((a) => a.getAttribute("href"));
  assert.deepEqual(links, ["/en/bookshelf/", "/en/blog/my-bookshelf/"]);
  view.cleanup();
});

test("chat UI persists conversation and assistant replies across page navigations and clears cleanly", async () => {
  const storage = createMemoryStorage();
  const requests = [];
  const makeFetch = () => async (_url, init) => {
    const body = JSON.parse(String(init.body));
    requests.push(body);
    return new Response(
      JSON.stringify({
        mode: "hybrid-rag",
        status: "answered",
        corpus: "en:v1",
        reply: "FluentTube is open source under the MIT license.",
        claims: [
          {
            text: "FluentTube is open source.",
            sourceId: "en:project:fluenttube:overview",
            quote: "MIT licensed open source project.",
          },
        ],
        sources: [
          {
            id: "en:project:fluenttube:overview",
            entity: "fluenttube",
            title: "FluentTube AI",
            href: "/en/projects/fluenttube/",
            section: "Overview",
            links: { github: "https://github.com/cristianarando/fluenttube" },
            quote: "MIT licensed open source project.",
          },
        ],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };

  const page1 = mountChat({ storage, fetchImpl: makeFetch() });
  page1.openButton.click();
  assert.equal(page1.dialog.open, true, "launcher opens non-modal dialog");
  page1.openButton.click();
  assert.equal(page1.dialog.open, false, "launcher toggles open dialog closed");
  page1.openButton.click();
  page1.doc.dispatchEvent(
    new page1.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  assert.equal(page1.dialog.open, false, "Escape closes non-modal dialog");

  page1.openButton.click();
  page1.input.value = "How does FluentTube work?";
  page1.form.dispatchEvent(
    new page1.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const citationLink = page1.messages.querySelector("a.portfolio-chat__chip");
  citationLink.addEventListener("click", (e) => e.preventDefault());
  citationLink.dispatchEvent(
    new page1.w.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    }),
  );
  assert.equal(
    page1.dialog.open,
    true,
    "desktop keeps non-modal dialog open when clicking site links",
  );
  page1.cleanup();

  // Simulate navigating to another page on desktop with shared sessionStorage.
  const page2 = mountChat({ storage, fetchImpl: makeFetch() });
  assert.equal(
    page2.messages.querySelectorAll(".portfolio-chat__bubble").length,
    2,
    "conversation restores automatically after navigation",
  );
  assert.equal(
    page2.dialog.open,
    true,
    "desktop restores open panel state across navigation",
  );
  page2.input.value = "Is it open source?";
  page2.form.dispatchEvent(
    new page2.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].history, [
    {
      question: "How does FluentTube work?",
      answer: "FluentTube is open source under the MIT license.",
      entities: ["fluenttube"],
    },
  ]);
  assert.equal(
    page2.messages.querySelectorAll(".portfolio-chat__bubble").length,
    4,
  );

  // Mobile still closes dialog when following a citation link.
  const mobilePage = mountChat({
    storage,
    mobile: true,
    fetchImpl: makeFetch(),
  });
  assert.equal(
    mobilePage.dialog.open,
    false,
    "mobile stays collapsed after navigation",
  );
  mobilePage.openButton.click();
  const mobileChip = mobilePage.messages.querySelector(
    "a.portfolio-chat__chip",
  );
  mobileChip.addEventListener("click", (e) => e.preventDefault());
  mobileChip.dispatchEvent(
    new mobilePage.w.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    }),
  );
  assert.equal(
    mobilePage.dialog.open,
    false,
    "mobile closes dialog on link click",
  );
  mobilePage.cleanup();

  page2.dialog.close();
  page2.clearButton.click();
  assert.equal(page2.messages.childElementCount, 0);
  assert.equal(storage.getItem("portfolio-chat-state-v2"), null);

  page2.openButton.click();
  page2.input.value = "Another topic";
  page2.form.dispatchEvent(
    new page2.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(requests[2].history, undefined);
  page2.cleanup();
});

test("chat UI ignores corrupt/unsafe stored entries and survives throwing sessionStorage", () => {
  const storage = createMemoryStorage();
  storage.setItem(
    "portfolio-chat-state-v2",
    JSON.stringify({
      entries: [
        { role: "user", text: "Valid question" },
        {
          role: "assistant",
          result: {
            mode: "evidence",
            status: "matches",
            corpus: "en:v1",
            claims: [],
            sources: [
              {
                id: "bad",
                entity: "bad",
                title: "Bad",
                href: "javascript:alert(1)",
                section: "Bad",
                quote: "xss",
              },
            ],
          },
        },
        "corrupt-entry",
      ],
      turns: [{ question: "Bad turn", entities: ["../bad"] }],
    }),
  );

  const view1 = mountChat({ storage });
  assert.equal(
    view1.messages.querySelectorAll('a[href^="javascript:"]').length,
    0,
  );
  assert.equal(view1.messages.childElementCount, 1);
  view1.cleanup();

  const brokenStorage = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
    removeItem() {
      throw new Error("SecurityError");
    },
  };
  const view2 = mountChat({ storage: brokenStorage });
  assert.equal(view2.messages.childElementCount, 0);
  view2.openButton.click();
  view2.clearButton.click();
  view2.cleanup();
});

test("chat UI omits source cards when status is insufficient_evidence", async () => {
  const view = mountChat({
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          mode: "hybrid-rag",
          status: "insufficient_evidence",
          corpus: "en:v1",
          claims: [],
          sources: [
            {
              id: "en:about:0",
              entity: "about",
              title: "Hello World",
              href: "/en/blog/hello-world/",
              section: "Intro",
              quote: "Unrelated excerpt.",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
  });

  view.openButton.click();
  view.input.value = "hey, how are you?";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const bubbles = view.messages.querySelectorAll(".portfolio-chat__bubble");
  assert.equal(bubbles.length, 2);
  assert.equal(bubbles[1].textContent, enChat.empty);
  assert.equal(bubbles[1].querySelectorAll("a").length, 0);
  view.cleanup();
});

test("chat UI renders conversational replies and custom insufficient_evidence replies cleanly and persists them", async () => {
  const storage = createMemoryStorage();
  const responses = [
    {
      mode: "hybrid-rag",
      status: "conversational",
      corpus: "en:v1",
      reply:
        "Hey! I’m doing well, thanks. Ask me anything about Cristian’s work!",
      claims: [],
      sources: [],
    },
    {
      mode: "hybrid-rag",
      status: "insufficient_evidence",
      corpus: "en:v1",
      reply:
        "Cristian hasn’t published his favorite movie, though you can ask about his books!",
      claims: [],
      sources: [],
    },
  ];
  let idx = 0;

  const view1 = mountChat({
    storage,
    fetchImpl: async () =>
      new Response(JSON.stringify(responses[idx++]), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  view1.openButton.click();
  view1.input.value = "hey, how are you?";
  view1.form.dispatchEvent(
    new view1.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  view1.input.value = "favorite movie?";
  view1.form.dispatchEvent(
    new view1.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const bubbles1 = view1.messages.querySelectorAll(".portfolio-chat__bubble");
  assert.equal(bubbles1.length, 4);
  assert.equal(bubbles1[1].textContent, responses[0].reply);
  assert.equal(bubbles1[1].querySelectorAll("a").length, 0);
  assert.equal(bubbles1[1].querySelector("details"), null);
  assert.equal(bubbles1[3].textContent, responses[1].reply);
  assert.equal(bubbles1[3].querySelectorAll("a").length, 0);
  assert.equal(bubbles1[3].querySelector("details"), null);
  view1.cleanup();

  // Simulated navigation restores conversational bubbles safely
  const view2 = mountChat({ storage });
  const bubbles2 = view2.messages.querySelectorAll(".portfolio-chat__bubble");
  assert.equal(bubbles2.length, 4);
  assert.equal(bubbles2[1].textContent, responses[0].reply);
  assert.equal(bubbles2[3].textContent, responses[1].reply);
  view2.cleanup();
});

test("chat UI renders contact/CV chips without internal href, omits chips for href-less profile replies, and rejects unsafe contact URLs", async () => {
  const storage = createMemoryStorage();
  storage.setItem(
    "portfolio-chat-state-v2",
    JSON.stringify({
      entries: [
        {
          role: "assistant",
          result: {
            mode: "hybrid-rag",
            status: "answered",
            corpus: "en:v1",
            reply: "Bad link entry",
            claims: [
              {
                text: "Bad link",
                sourceId: "en:contact:bad",
                quote: "Bad link quote.",
              },
            ],
            sources: [
              {
                id: "en:contact:bad",
                entity: "contact-linkedin",
                title: "LinkedIn",
                section: "LinkedIn",
                quote: "Bad link quote.",
                links: { linkedin: "https://evil.example/phish" },
              },
            ],
          },
        },
        {
          role: "assistant",
          result: {
            mode: "hybrid-rag",
            status: "answered",
            corpus: "en:v1",
            reply: "Bad cv entry",
            claims: [
              {
                text: "Bad cv",
                sourceId: "en:contact:badcv",
                quote: "Bad cv quote.",
              },
            ],
            sources: [
              {
                id: "en:contact:badcv",
                entity: "contact-cv",
                title: "CV",
                section: "CV",
                quote: "Bad cv quote.",
                links: { cv: "/cv/secret.pdf" },
              },
            ],
          },
        },
      ],
      turns: [],
    }),
  );

  const responses = [
    {
      mode: "hybrid-rag",
      status: "answered",
      corpus: "en:v1",
      reply:
        "You can connect with me on LinkedIn, GitHub, email, or view my CV.",
      claims: [
        {
          text: "LinkedIn and contact channels.",
          sourceId: "en:contact:contact-overview:all",
          quote: "LinkedIn handle cristianarando",
        },
      ],
      sources: [
        {
          id: "en:contact:contact-overview:all",
          entity: "contact-overview",
          title: "Contact & Social Links",
          section: "Contact",
          quote: "LinkedIn handle cristianarando",
          links: {
            linkedin: "https://linkedin.com/in/cristianarando",
            github: "https://github.com/cristianarando",
            email: "mailto:crisarandosyse@gmail.com",
            cv: "/cv/cv_en.pdf",
            linksHub: "https://links.cristianarando.dev",
            twitter: "https://x.com/cristianarando",
          },
        },
      ],
    },
    {
      mode: "hybrid-rag",
      status: "answered",
      corpus: "en:v1",
      reply:
        "Interstellar is one of my favorite movies, and I love horror games.",
      claims: [
        {
          text: "Interstellar and horror games.",
          sourceId: "en:profile:movies-video-games:1",
          quote: "Interstellar is easily one of my all-time favorite movies.",
        },
      ],
      sources: [
        {
          id: "en:profile:movies-video-games:1",
          entity: "profile-movies-video-games",
          title: "Movies & Video Games",
          section: "Movies & Video Games",
          quote: "Interstellar is easily one of my all-time favorite movies.",
        },
      ],
    },
  ];
  let idx = 0;

  const view = mountChat({
    storage,
    fetchImpl: async () =>
      new Response(JSON.stringify(responses[idx++]), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  // Corrupt stored entries with unsafe contact/CV links were filtered out.
  assert.equal(view.messages.childElementCount, 0);

  view.openButton.click();
  view.input.value = "your linkedin?";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  view.input.value = "favorite movie?";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const bubbles = view.messages.querySelectorAll(".portfolio-chat__bubble");
  assert.equal(bubbles.length, 4);

  const contactChips = [
    ...bubbles[1].querySelectorAll("a.portfolio-chat__chip"),
  ];
  assert.deepEqual(
    contactChips.map((a) => ({
      text: a.textContent,
      href: a.getAttribute("href"),
      target: a.getAttribute("target"),
      hasIcon: Boolean(
        a.querySelector('svg.portfolio-chat__chip-icon[aria-hidden="true"]'),
      ),
    })),
    [
      {
        text: "LinkedIn",
        href: "https://linkedin.com/in/cristianarando",
        target: "_blank",
        hasIcon: true,
      },
      {
        text: "GitHub",
        href: "https://github.com/cristianarando",
        target: "_blank",
        hasIcon: true,
      },
      {
        text: "Email",
        href: "mailto:crisarandosyse@gmail.com",
        target: null,
        hasIcon: true,
      },
      {
        text: "View CV",
        href: "/cv/cv_en.pdf",
        target: "_blank",
        hasIcon: true,
      },
      {
        text: "All links",
        href: "https://links.cristianarando.dev",
        target: "_blank",
        hasIcon: true,
      },
      {
        text: "X / Twitter",
        href: "https://x.com/cristianarando",
        target: "_blank",
        hasIcon: true,
      },
    ],
  );

  // Profile answer without href or links renders NO chip bar, while still saving entity turn.
  assert.equal(bubbles[3].querySelector(".portfolio-chat__chips"), null);
  const persisted = JSON.parse(storage.getItem("portfolio-chat-state-v2"));
  assert.deepEqual(persisted.turns[1].entities, ["profile-movies-video-games"]);
  view.cleanup();
});

test("chat UI formats multi-paragraph prose, bullet lists, and bold emphasis without innerHTML XSS", async () => {
  const payload = {
    mode: "hybrid-rag",
    status: "answered",
    corpus: "en:v1",
    reply:
      "My favourite author is **Fyodor Dostoevsky**.\n\nNonetheless, here are the three works that stayed with me:\n- **Notes from Underground**: psychological study\n- **Crime and Punishment**: moral guilt\n- **The Brothers Karamazov**: free will and <script>alert(1)</script>",
    claims: [
      {
        text: "Favourite author Dostoevsky.",
        sourceId: "en:profile:favourite-author-impactful-books:1",
        quote: "My favourite author is Fyodor Dostoevsky, without a doubt.",
      },
    ],
    sources: [
      {
        id: "en:profile:favourite-author-impactful-books:1",
        entity: "profile-favourite-author-impactful-books",
        title: "Bookshelf",
        href: "/en/bookshelf/",
        section: "Favourite Author & Impactful Books",
        quote: "My favourite author is Fyodor Dostoevsky, without a doubt.",
      },
    ],
  };

  const view = mountChat({
    fetchImpl: async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  view.openButton.click();
  view.input.value = "your favourite writer?";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  const bubble = view.messages.querySelectorAll(".portfolio-chat__bubble")[1];
  const paragraphs = [...bubble.querySelectorAll("p")];
  const listItems = [
    ...bubble.querySelectorAll("ul.portfolio-chat__list > li"),
  ];
  assert.equal(paragraphs.length, 2);
  assert.equal(listItems.length, 3);
  assert.equal(bubble.querySelectorAll("script").length, 0);
  assert.match(listItems[2].textContent ?? "", /<script>alert\(1\)<\/script>/);
  assert.deepEqual(
    [...bubble.querySelectorAll("strong")].map((s) => s.textContent),
    [
      "Fyodor Dostoevsky",
      "Notes from Underground",
      "Crime and Punishment",
      "The Brothers Karamazov",
    ],
  );
  view.cleanup();
});

test("chat UI submits page-aware context pills and deduplicates/escapes verified claim quotes", async () => {
  let submittedQuestion = "";
  const payload = {
    mode: "hybrid-rag",
    status: "answered",
    corpus: "en:v1",
    reply: "OneLink decouples writes through BullMQ.",
    claims: [
      {
        text: "Claim one.",
        sourceId: "en:project:onelink-saas:architecture",
        quote: "Redis 7 Stack + BullMQ for async click ingestion.",
      },
      {
        text: "Duplicate quote should collapse.",
        sourceId: "en:project:onelink-saas:architecture",
        quote: "Redis 7 Stack + BullMQ for async click ingestion.",
      },
      {
        text: "Malicious script string stays inert text.",
        sourceId: "en:project:onelink-saas:overview",
        quote: "<script>alert(1)</script> safe excerpt",
      },
    ],
    sources: [
      {
        id: "en:project:onelink-saas:architecture",
        entity: "onelink-saas",
        title: "OneLink SaaS",
        href: "/en/projects/onelink-saas/",
        section: "Architecture",
        quote: "Redis 7 Stack + BullMQ for async click ingestion.",
      },
    ],
  };

  const view = mountChat({
    contextPrompts: ["How is OneLink SaaS architected?"],
    fetchImpl: async (_url, init) => {
      submittedQuestion = JSON.parse(String(init.body)).question;
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  view.openButton.click();
  const contextPill = view.doc.querySelector(
    "[data-chat-context] [data-chat-example]",
  );
  assert.ok(contextPill);
  contextPill.click();
  await new Promise((resolve) => setTimeout(resolve, 25));

  assert.equal(submittedQuestion, "How is OneLink SaaS architected?");
  const bubble = view.messages.querySelectorAll(".portfolio-chat__bubble")[1];
  const quotes = bubble.querySelectorAll("blockquote.portfolio-chat__quote");
  assert.equal(quotes.length, 2, "duplicate quotes collapsed to unique set");
  assert.equal(bubble.querySelectorAll("script").length, 0);
  assert.match(quotes[1].textContent ?? "", /<script>alert\(1\)<\/script>/);
  view.cleanup();
});

test("chat UI renders inline skeleton bubble without footer wait text and anchors scroll to start of long replies", async () => {
  let resolvePending;
  const view = mountChat({
    fetchImpl: () =>
      new Promise((resolve) => {
        resolvePending = resolve;
      }),
  });

  const historyEl = view.doc.querySelector("[data-chat-history]");
  const statusEl = view.doc.querySelector("[data-chat-status]");
  const sendBtn = view.doc.querySelector("[data-chat-send]");
  const scrollCalls = [];
  historyEl.scrollTo = (opts) => {
    scrollCalls.push(opts);
    if (typeof opts?.top === "number") historyEl.scrollTop = opts.top;
  };
  Object.defineProperty(historyEl, "clientHeight", {
    value: 300,
    configurable: true,
  });

  view.openButton.click();
  view.input.value = "Tell me about architecture";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 10));

  // Skeleton row exists inline, visible footer status stays clean, Stop mode active
  const skeleton = view.messages.querySelector(".portfolio-chat__skeleton-row");
  assert.ok(skeleton, "inline skeleton row renders during pending reply");
  assert.equal(
    skeleton.querySelectorAll(".portfolio-chat__skeleton-line").length,
    3,
  );
  assert.equal(statusEl.textContent, "", "visible footer omits waiting copy");
  assert.equal(sendBtn.dataset.busy, "true");
  assert.equal(sendBtn.textContent, enChat.stop);

  // Mock tall geometry on the upcoming assistant row when resolved
  const origAppend = view.messages.append.bind(view.messages);
  view.messages.append = (...nodes) => {
    origAppend(...nodes);
    for (const node of nodes) {
      if (
        node instanceof view.w.HTMLElement &&
        !node.classList.contains("portfolio-chat__skeleton-row")
      ) {
        Object.defineProperty(node, "offsetTop", {
          value: 140,
          configurable: true,
        });
        Object.defineProperty(node, "offsetHeight", {
          value: 620,
          configurable: true,
        });
      }
    }
  };

  resolvePending(
    new Response(
      JSON.stringify({
        mode: "hybrid-rag",
        status: "conversational",
        corpus: "en:v1",
        reply: "Long response starting right at the top.",
        claims: [],
        sources: [],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    ),
  );
  await new Promise((resolve) => setTimeout(resolve, 25));

  assert.equal(
    view.messages.querySelector(".portfolio-chat__skeleton-row"),
    null,
    "skeleton row is removed once response renders",
  );
  assert.equal(
    scrollCalls.at(-1)?.top,
    128,
    "scroll anchors to start of assistant message (offsetTop - 12)",
  );
  assert.equal(sendBtn.dataset.busy, undefined);
  assert.equal(sendBtn.textContent, enChat.send);

  // Stop button cancels an in-flight request cleanly
  view.input.value = "Another question";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(view.messages.querySelector(".portfolio-chat__skeleton-row"));
  sendBtn.click();
  assert.equal(
    view.messages.querySelector(".portfolio-chat__skeleton-row"),
    null,
  );
  assert.equal(statusEl.textContent, "");
  assert.equal(sendBtn.dataset.busy, undefined);

  view.cleanup();
});

test("stopping a request allows immediate resubmission and late failures cannot remove the new loader", async () => {
  const pending = [];
  const view = mountChat({
    fetchImpl: () =>
      new Promise((resolve, reject) => pending.push({ resolve, reject })),
  });
  const send = view.doc.querySelector("[data-chat-send]");
  const submit = (question) => {
    view.input.value = question;
    view.form.dispatchEvent(
      new view.w.Event("submit", { bubbles: true, cancelable: true }),
    );
  };
  view.openButton.click();
  submit("first");
  send.click();
  submit("second");
  assert.equal(pending.length, 2);
  pending[0].reject(new Error("cancelled"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(view.messages.querySelector(".portfolio-chat__skeleton-row"));
  assert.equal(send.dataset.busy, "true");
  pending[1].resolve(
    Response.json({
      mode: "evidence",
      status: "conversational",
      corpus: "en:v1",
      claims: [],
      sources: [],
      reply: "Current reply",
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.match(view.messages.textContent, /Current reply/);
  view.cleanup();
});

test("malformed network responses are rejected before modifying the answer history", async () => {
  const view = mountChat({
    fetchImpl: async () => Response.json({ reply: "Missing fields" }),
  });
  view.openButton.click();
  view.input.value = "retry this";
  view.form.dispatchEvent(
    new view.w.Event("submit", { bubbles: true, cancelable: true }),
  );
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.doesNotMatch(view.messages.textContent, /Missing fields/);
  assert.equal(view.input.value, "retry this");
  assert.equal(
    view.doc.querySelector("[data-chat-status]").textContent,
    enChat.error,
  );
  view.cleanup();
});

test("the chat accepts evidence for every canonical portfolio source", () => {
  const profile = readFileSync("src/data/digital-twin-profile.md", "utf8");
  for (const passage of canonicalCorpus(profile)) {
    assert.ok(
      chatState.isValidResult({
        mode: "evidence",
        status: "matches",
        claims: [],
        corpus: "v1",
        sources: [{ ...passage, quote: passage.text }],
      }),
      passage.id,
    );
  }
});
