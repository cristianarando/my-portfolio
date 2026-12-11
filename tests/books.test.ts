import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBooks } from "../src/utils/books.ts";

const stripFrontmatter = (mdx: string) =>
  mdx.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");

test("bookshelf preserves status and associates existing notes without carrying authors across themes", () => {
  const shelf =
    "## Philosophy\n**Plato**\n- [x] _The Republic_\n- [ ] _Other_\n## Literature\n- [ ] _1984_ — _George Orwell_\n- [ ] _Anonymous_";
  const notable =
    "- **The Republic** — _Plato_\n  > A note already written by the author.\n- **1984** — _George Orwell_";
  const books = parseBooks(shelf, notable);
  assert.equal(books.length, 4);
  assert.equal(books[0].author, "Plato");
  assert.equal(books[0].status, "read");
  assert.equal(books[0].note, "A note already written by the author.");
  assert.equal(books[2].author, "George Orwell");
  assert.equal(books[2].status, "planned");
  assert.equal(books[3].author, "");
});

test("all localized my-bookshelf posts stay in sync with expected read/total counts and authors", () => {
  const locales = ["en", "es", "de", "ru", "ja"];
  const byLocale = new Map<string, ReturnType<typeof parseBooks>>();

  for (const lang of locales) {
    const shelfPath = resolve(`src/content/blog/${lang}/my-bookshelf.mdx`);
    const notablePath = resolve(
      `src/content/blog/${lang}/my-most-notable-reads.mdx`,
    );
    const shelfMdx = readFileSync(shelfPath, "utf8");
    const notableMdx = readFileSync(notablePath, "utf8");

    assert.match(
      shelfMdx,
      /^updatedDate:\s*2026-12-11$/m,
      `${lang} my-bookshelf.mdx must declare updatedDate: 2026-12-11`,
    );

    const books = parseBooks(
      stripFrontmatter(shelfMdx),
      stripFrontmatter(notableMdx),
    );
    assert.equal(books.length, 90, `${lang} total book count mismatch`);
    assert.equal(
      books.filter((b) => b.status === "read").length,
      48,
      `${lang} read book count mismatch`,
    );
    for (const book of books) {
      assert.ok(book.title.length > 0, `${lang} book missing title`);
      assert.ok(book.theme.length > 0, `${lang} book missing theme`);
    }
    byLocale.set(lang, books);
  }

  const assertReadBook = (
    lang: string,
    title: string,
    expectedAuthor?: string,
  ) => {
    const found = (byLocale.get(lang) ?? []).find((b) => b.title === title);
    assert.ok(found, `${lang} missing book "${title}"`);
    assert.equal(found.status, "read", `${lang} "${title}" should be read`);
    if (expectedAuthor) {
      assert.equal(found.author, expectedAuthor);
    } else {
      assert.ok(found.author.length > 0, `${lang} "${title}" missing author`);
    }
  };

  for (const [lang, metaTitle, medTitle, cleanTitle] of [
    ["en", "The Metamorphosis", "Meditations", "Clean Code"],
    ["es", "La metamorfosis", "Meditaciones", "Código limpio"],
  ]) {
    assertReadBook(lang, metaTitle, "Franz Kafka");
    assertReadBook(lang, medTitle);
    assertReadBook(lang, cleanTitle, "Robert C. Martin");
    assertReadBook(lang, "Communication Patterns", "Jacqui Read (O'Reilly)");
    assertReadBook(
      lang,
      "Fundamentals of Software Engineering",
      "Nathaniel Schutta & Dan Vega",
    );
    assertReadBook(lang, "Acing the System Design Interview", "Zhiyong Tan");
    assertReadBook(
      lang,
      "Sustainable Software Architecture",
      "Carola Lilienthal",
    );
    assertReadBook(
      lang,
      "The C4 Model: Visualizing Software Architecture",
      "Simon Brown",
    );
    assertReadBook(lang, "Learning Systems Thinking", "Diana Montalion");
    assertReadBook(lang, "Learning Agile", "Jennifer Greene");
  }
});
