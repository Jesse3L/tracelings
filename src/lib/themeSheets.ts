// One-page themed worksheets for the /worksheets/<theme>/ pages: the program's own themed page builders
// (count, ten frames, picture addition, more or less, word problems, trace the sentence), one page at a time.
// Drawn in the browser; the child's name never leaves the device.
import type { Page, Paper } from './sheet';
import type { ThemeId } from './program/types';
import { freeWeekContent } from './program/templates';
import {
  themedCountPage, themedTenFramePage, themedAdditionPage, themedMoreLessPage, wordProblemsPage, tracingSentencePage,
  type ThemedOptions,
} from './program/pages';
import { WP_THEMES, buildWordProblemPage } from './wordProblems';
import { rng } from './homeschool';

export type ThemeSheetKind = 'count' | 'ten-frames' | 'addition' | 'more-less' | 'word-problems' | 'trace-sentence';
export type ThemeLevel = 'pre-k' | 'kindergarten';

export const THEME_SHEET_KINDS: { v: ThemeSheetKind; label: string; sub: Record<ThemeLevel, string> }[] = [
  { v: 'count', label: 'Count and color', sub: { 'pre-k': 'Trace a number from 1 to 10, count the pictures, color that many', kindergarten: 'Numbers 6 to 20: trace, count the group, color that many' } },
  { v: 'ten-frames', label: 'Ten frames', sub: { 'pre-k': 'Count the pictures in each ten frame', kindergarten: 'Two kinds of pictures in each frame: how many in all?' } },
  { v: 'addition', label: 'Picture addition', sub: { 'pre-k': 'Add two small groups, within 5', kindergarten: 'Add two groups, within 10' } },
  { v: 'more-less', label: 'More or fewer', sub: { 'pre-k': 'Circle the group with more', kindergarten: 'Circle the group with more, or the one with fewer' } },
  { v: 'word-problems', label: 'Word problems', sub: { 'pre-k': 'Tiny read-aloud stories within 5', kindergarten: 'Read-aloud add or subtract stories within 10' } },
  { v: 'trace-sentence', label: 'Trace the sentence', sub: { 'pre-k': 'Read a short sentence together, then trace it', kindergarten: 'Read it, trace it, write it, draw it' } },
];

export interface ThemeSheetOptions {
  kind: ThemeSheetKind;
  theme: ThemeId;
  level: ThemeLevel;
  name: string;
  paper: Paper;
  credit: boolean;
  seed: number;
}

const LEVEL_LABEL: Record<ThemeLevel, string> = { 'pre-k': 'Pre-K', kindergarten: 'Kindergarten' };
const hasWordMaker = (t: ThemeId) => WP_THEMES.some((x) => x.v === t);

/** The number a counting or ten frame page is about, picked from the seed so "New page" changes it. */
function pickNumber(o: ThemeSheetOptions, lo: number, hi: number) {
  const r = rng(`${o.theme}-${o.kind}-${o.seed}`);
  return lo + Math.floor(r() * (hi - lo + 1));
}

export function buildThemeSheet(o: ThemeSheetOptions): Page {
  const kindLabel = THEME_SHEET_KINDS.find((k) => k.v === o.kind)!.label;
  const t: ThemedOptions = {
    name: o.name, theme: o.theme, paper: o.paper, credit: o.credit,
    label: `${LEVEL_LABEL[o.level]} ${kindLabel.toLowerCase()}`,
    seed: `${o.theme}-${o.level}-${o.seed}`,
  };
  const pre = o.level === 'pre-k';
  switch (o.kind) {
    case 'count':
      return themedCountPage(t, pre ? pickNumber(o, 1, 10) : pickNumber(o, 6, 20));
    case 'ten-frames':
      return themedTenFramePage(t, pre ? { number: pickNumber(o, 3, 8) } : { addTo: 10 });
    case 'addition':
      return themedAdditionPage(t, pre ? 5 : 10);
    case 'more-less':
      return themedMoreLessPage(t, pre ? 5 : 10, !pre);
    case 'word-problems':
      if (hasWordMaker(o.theme)) {
        return buildWordProblemPage({ kind: pre ? 'wp-add' : 'wp-mixed', range: pre ? 5 : 10, theme: o.theme, name: o.name, paper: o.paper, credit: o.credit, seed: o.seed, label: t.label });
      }
      return wordProblemsPage(t, freeWeekContent(o.theme, o.level).wordProblems);
    case 'trace-sentence':
      return tracingSentencePage(t, freeWeekContent(o.theme, o.level).tracingSentence, o.level);
  }
}
