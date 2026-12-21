/**
 * Заметка, заведённая по шаблону, открывается в новой вкладке рядом, а не
 * вместо текущей (слово владельца 20261221: команда «Перенести хайлайты книги в
 * заметку…», формат «Статья»).
 *
 * Вкладки здесь — запись вызовов, а не двойник Obsidian: проверяется решение
 * «открывать ли и куда», которое принимает `open-note.ts`. Что `main.ts` ходит
 * к заметке ИМЕННО через это решение, а не мимо него, сторожит последний случай
 * — по тексту `main.ts`, иначе проверка держала бы предмет и не видела, что его
 * не зовут (постмортем 20260926).
 *
 * Резы (прогнаны 20261221 на закоммиченном дереве `ce540a13`, `npx vitest run
 * test/open-note.test.ts`, каждый — код 1):
 * - в `showNote` убрать `await tabs.open(leaf, path)` (вкладка заводится, файл в
 *   неё не открывается) — краснеют «полный перенос — новая вкладка рядом» и
 *   «у записи с заметкой — тоже рядом»;
 * - в `showNote` вместо `tabs.newTab()` взять текущую вкладку
 *   `tabs.leaves()[0]` (прежнее «замещать текущую») — краснеют те же два;
 * - в `showNote` не искать открытую (всегда новая вкладка) — краснеют «заметка
 *   уже открыта — вкладка не удваивается» и «у записи с заметкой — тоже рядом»;
 * - в `carriedWhole` убрать проверку отказов — краснеет «неполный перенос —
 *   вкладок нет» (случай «записана, но с отказом»). «Отказ — вкладок нет» на
 *   этом резе ЗЕЛЁНЫЙ, и это верно: у отказавшей заметки нет записи, её держит
 *   проверка `written`;
 * - в `showNote` не переключаться на новую вкладку (`tabs.reveal(leaf)`) —
 *   краснеют «полный перенос — новая вкладка рядом» и «у записи с заметкой —
 *   тоже рядом» (жалоба владельца 20261221 на 0.4.1: вкладка открывалась фоном,
 *   а проверка считала вкладки и фокуса не видела);
 * - в `createNotes` (`main.ts`) вернуть `openLinkText(path, "", false)` вместо
 *   `showCreatedNote` — краснеет «main.ts открывает заметку только через
 *   open-note».
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { carriedWhole, showCreatedNote, showNote, type NoteTabs } from "../src/open-note";
import type { SyncReport } from "../src/sync/pass";

const PATH = "Библиотека/Статьи/Медленное чтение.md";

interface Leaf {
  readonly id: string;
  path: string | undefined;
}

/** Вкладки как запись: что заводили, что открывали, на что переключались. */
function tabsOf(open: Array<string | undefined>): { tabs: NoteTabs<Leaf>; log: string[]; all: Leaf[] } {
  const all: Leaf[] = open.map((path, index) => ({ id: `вкладка-${index}`, path }));
  const log: string[] = [];
  const tabs: NoteTabs<Leaf> = {
    leaves: () => [...all],
    pathOf: (leaf) => leaf.path,
    reveal: async (leaf) => {
      log.push(`переключиться ${leaf.id}`);
    },
    newTab: () => {
      const leaf: Leaf = { id: `новая-${all.length}`, path: undefined };
      all.push(leaf);
      log.push(`новая вкладка ${leaf.id}`);
      return leaf;
    },
    open: async (leaf, path) => {
      leaf.path = path;
      log.push(`открыть ${path} в ${leaf.id}`);
    },
  };
  return { tabs, log, all };
}

function report(change: Partial<SyncReport> = {}): SyncReport {
  return {
    stamp: "20261221 1200",
    visited: [PATH],
    written: [PATH],
    quotes: { [PATH]: 12 },
    deferred: [],
    missing: [],
    refusals: [],
    conflicts: {},
    removed: {},
    deleted: {},
    unknownBooks: {},
    ...change,
  };
}

describe("заметка по шаблону открывается рядом, а не вместо", () => {
  test("полный перенос — новая вкладка рядом, текущая не тронута", async () => {
    const { tabs, log, all } = tabsOf(["Дневник/20261221.md"]);
    expect(await showCreatedNote(tabs, report(), PATH)).toBe("opened");
    expect(log).toEqual(["новая вкладка новая-1", `открыть ${PATH} в новая-1`, "переключиться новая-1"]);
    expect(all[0].path).toBe("Дневник/20261221.md");
  });

  test("заметка уже открыта — вкладка не удваивается, переключаемся на ту", async () => {
    const { tabs, log, all } = tabsOf(["Дневник/20261221.md", PATH]);
    expect(await showCreatedNote(tabs, report(), PATH)).toBe("revealed");
    expect(log).toEqual(["переключиться вкладка-1"]);
    expect(all.length).toBe(2);
  });

  test("отказ — вкладок нет", async () => {
    const { tabs, log } = tabsOf(["Дневник/20261221.md"]);
    const refused = report({
      written: [],
      refusals: [{ path: PATH, refused: "render-failed", message: "шаблон не отрисовался" }],
    });
    expect(await showCreatedNote(tabs, refused, PATH)).toBeUndefined();
    expect(log).toEqual([]);
  });

  test("неполный перенос — вкладок нет", async () => {
    const cases: Array<[string, SyncReport | undefined]> = [
      ["прохода не было", undefined],
      ["запись отложена", report({ written: [], deferred: [PATH] })],
      ["заметки нет на месте", report({ written: [], missing: [PATH] })],
      ["заметка не записана", report({ written: [] })],
      // Отказ при записанном пути — тоже не успех: отказ сильнее.
      ["записана, но с отказом", report({ refusals: [{ path: PATH, refused: "render-failed", message: "" }] })],
    ];
    for (const [why, one] of cases) {
      const { tabs, log } = tabsOf(["Дневник/20261221.md"]);
      expect([why, await showCreatedNote(tabs, one, PATH), log]).toEqual([why, undefined, []]);
      expect([why, carriedWhole(one, PATH)]).toEqual([why, false]);
    }
  });

  test("отказ по ДРУГОЙ заметке прохода успеху этой не мешает", () => {
    const other = report({ refusals: [{ path: "Другая.md", refused: "render-failed", message: "" }] });
    expect(carriedWhole(other, PATH)).toBe(true);
  });

  test("у записи с заметкой — тоже рядом: открыта — переключиться, нет — новая вкладка", async () => {
    const first = tabsOf(["Дневник/20261221.md"]);
    expect(await showNote(first.tabs, PATH)).toBe("opened");
    expect(first.log).toEqual(["новая вкладка новая-1", `открыть ${PATH} в новая-1`, "переключиться новая-1"]);
    const second = tabsOf([PATH, "Дневник/20261221.md"]);
    expect(await showNote(second.tabs, PATH)).toBe("revealed");
    expect(second.log).toEqual(["переключиться вкладка-0"]);
  });

  test("main.ts открывает заметку только через open-note", () => {
    const here = fileURLToPath(new URL(".", import.meta.url));
    const main = readFileSync(join(here, "..", "src", "main.ts"), "utf8");
    const body = (name: string): string => {
      const start = main.indexOf(`private async ${name}(`);
      expect([name, start >= 0]).toEqual([name, true]);
      const end = main.indexOf("\n  private ", start + 1);
      return main.slice(start, end);
    };
    const create = body("createNotes");
    const take = body("takeBookChoice");
    expect(create.includes("openLinkText(")).toBe(false);
    expect(take.includes("openLinkText(")).toBe(false);
    expect(create.includes("showCreatedNote(this.noteTabs(), run?.report, path)")).toBe(true);
    expect(take.includes("showNote(this.noteTabs(), path)")).toBe(true);
    // Новая вкладка — именно вкладкой рядом, не текущей (`getLeaf(false)`).
    expect(main.includes('newTab: () => workspace.getLeaf("tab")')).toBe(true);
  });
});
