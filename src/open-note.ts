/**
 * Показать заметку, не замещая вкладку человека (слово владельца 20261221).
 *
 * Команда «Перенести хайлайты книги в заметку…» заводит заметку по шаблону
 * формата. Прежде новая заметка открывалась В ТЕКУЩЕЙ вкладке
 * (`openLinkText(path, "", false)`), и то, что человек читал, пропадало из
 * виду — приходилось листать историю вкладки назад. Теперь:
 *
 * - заметка заведена и ВСЕ хайлайты легли — она открывается в новой вкладке
 *   рядом (`getLeaf("tab")`, затем `openFile`), и фокус переходит на неё;
 * - заметка уже открыта в какой-то вкладке — второй не заводим, переключаемся
 *   на ту;
 * - полного успеха нет (отказ, отложено, заметки нет на месте, шаблон не
 *   отрисовался, прохода не было) — вкладок не открываем вовсе: про беду уже
 *   сказано словами прохода, а полупустая заметка перед глазами выдавала бы
 *   себя за удачу;
 * - текущую вкладку человека не замещаем никогда: открытие идёт только в
 *   вкладку, которую мы же и завели.
 *
 * На телефоне `getLeaf("tab")` кладёт заметку новой вкладкой в переключатель
 * вкладок Obsidian — прежняя остаётся там же, поэтому ветки «для телефона» нет.
 *
 * Модуль не знает Obsidian: вкладки ему подаёт `main.ts` портом `NoteTabs`.
 * Так решение «открывать или нет и куда» проверяется без приложения.
 */
import type { SyncReport } from "./sync/pass";

/** Вкладки Obsidian — ровно то, что нужно решению. */
export interface NoteTabs<L> {
  /** Все вкладки с заметками, в том числе ещё не загруженные (отложенные). */
  leaves(): readonly L[];
  /** Путь заметки во вкладке; не заметка — `undefined`. */
  pathOf(leaf: L): string | undefined;
  /** Переключиться на эту вкладку. */
  reveal(leaf: L): Promise<void>;
  /** Новая вкладка рядом — `workspace.getLeaf("tab")`. */
  newTab(): L;
  /** Открыть файл во вкладке — `leaf.openFile`. */
  open(leaf: L, path: string): Promise<void>;
}

/** Чем кончился показ. */
export type Shown = "revealed" | "opened";

/**
 * Перенеслось ли в заметку всё: проход был, заметка записана, и ни отказа, ни
 * отложенной записи, ни пропажи по ней нет.
 *
 * Число хайлайтов в заметке с числом книги не сравнивается нарочно: шаблон
 * формата вправе отбирать хайлайты (фильтры по цвету и меткам), и меньше —
 * тоже полный перенос.
 */
export function carriedWhole(report: SyncReport | undefined, path: string): boolean {
  if (report === undefined) return false;
  if (!report.written.includes(path)) return false;
  if (report.deferred.includes(path)) return false;
  if (report.missing.includes(path)) return false;
  if (report.refusals.some((one) => one.path === path)) return false;
  return true;
}

/**
 * Показать заметку: открыта — переключиться на её вкладку, нет — открыть в
 * новой вкладке рядом. Текущая вкладка не замещается.
 */
export async function showNote<L>(tabs: NoteTabs<L>, path: string): Promise<Shown> {
  const open = tabs.leaves().find((leaf) => tabs.pathOf(leaf) === path);
  if (open !== undefined) {
    await tabs.reveal(open);
    return "revealed";
  }
  const leaf = tabs.newTab();
  await tabs.open(leaf, path);
  // Открыть мало — на неё надо перейти: `getLeaf("tab")` делает вкладку
  // активной, только если в Obsidian включено «Always focus new tabs»
  // (`focusNewTab`, `createLeafInTabGroup` в app.js 1.16.1), а `openFile` без
  // `active` активной её не делает. У владельца настройка выключена, и 0.4.1
  // клала заметку ФОНОМ в конец ряда (жалоба 20261221; стенд CDP с
  // `focusNewTab: false` повторил это на 0.4.1 и показал починку на 0.4.2).
  await tabs.reveal(leaf);
  return "opened";
}

/**
 * Заметка, только что заведённая по шаблону: показать её, если перенос полный;
 * иначе — ничего (ответ `undefined`).
 */
export async function showCreatedNote<L>(
  tabs: NoteTabs<L>,
  report: SyncReport | undefined,
  path: string,
): Promise<Shown | undefined> {
  if (!carriedWhole(report, path)) return undefined;
  return await showNote(tabs, path);
}
