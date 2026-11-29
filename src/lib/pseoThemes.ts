// Rows for the programmatic /worksheets/<theme>/ pages. Source of truth: pseo/data/themes.json.
import data from '../../pseo/data/themes.json';
import type { ThemeId } from './program/types';

export interface ThemeRow {
  slug: string;
  theme: ThemeId;
  publish: boolean;
  word: string;
  things: string;
  title: string;
  h1: string;
  description: string;
  answer: string;
  why: string;
  tip: string;
  keywords: { kw: string; volume: number; sd: number }[];
  coloring: { slug: string; label: string } | null;
  letter: { l: string; word: string };
  verified_on: string;
}

/** Rows with publish: true, in ranked order. A row with publish: false makes no page. */
export const publishedThemes = (): ThemeRow[] => (data.rows as unknown as ThemeRow[]).filter((r) => r.publish);
