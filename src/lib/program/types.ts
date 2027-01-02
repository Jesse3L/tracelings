// Shared contract for the personalized program (see docs/program-plan.md).
// Part A (content + plan engine) and Part B (accounts, storage, AI) both build against these types.
// Nothing in here may ever hold a child's name: names stay in the browser.

import type { Level } from '../homeschool';

export type ThemeId =
  | 'dinosaurs' | 'trucks' | 'unicorns' | 'ocean' | 'space' | 'farm'
  | 'bugs' | 'castles' | 'trains' | 'sports' | 'pets' | 'jungle';

/** Skills the placement check and weekly check-ins track. */
export type SkillId =
  | 'name-writing'      // writes own name
  | 'letter-names'      // names most capital and lowercase letters
  | 'letter-sounds'     // knows most letter sounds
  | 'blending'          // blends sounds into short words (c-a-t)
  | 'word-families'     // reads short-vowel word families
  | 'sight-words'       // reads early Dolch words
  | 'count-10'          // counts objects to 10
  | 'count-20'          // counts objects to 20
  | 'numerals'          // recognizes and writes numerals
  | 'compare'           // more or less
  | 'add-5'             // adds within 5
  | 'add-10';           // adds within 10

export type SkillState = 'not-yet' | 'learning' | 'got-it';

/** Stored on the server for paying members, and in localStorage for everyone. No name, no birthday. */
export interface ChildProfile {
  id: string;                 // random id made in the browser, e.g. "c_8f2k1x"
  ageYears: 3 | 4 | 5 | 6 | 7;
  skills: Partial<Record<SkillId, SkillState>>;
  interests: ThemeId[];       // 1 to 3
  daysPerWeek: 3 | 4 | 5;
  minutesPerDay: 10 | 15 | 20 | 30;
  faith: boolean;
  createdAt: string;          // ISO date
}

/** One week of a child's personalized plan. Built by the rules engine from the existing PLANS weeks. */
export interface ProgramWeek {
  index: number;              // 1-based position in this child's plan
  level: Level;
  baseWeek: number;           // the week number in PLANS[level] it is built from
  theme: ThemeId;             // which interest this week leans on (rotates through interests)
  focus: SkillId[];           // skills taught or reviewed this week
  extraReview?: boolean;      // inserted because a check-in said "still working"
  /** Added in Part A: the week's math step. Math runs on its own track, so a child who already counts to 20
   *  works on bigger numbers even during an early letter week. Missing means "use the base week's math". */
  math?: { number?: number; addTo?: 5 | 10 };
}

export interface ChildPlan {
  childId: string;
  level: Level;
  weeks: ProgramWeek[];       // typically 36
  current: number;            // index of the current week
}

export interface CheckIn {
  childId: string;
  weekIndex: number;
  results: Partial<Record<SkillId, 'got-it' | 'still-working'>>;
  at: string;                 // ISO date
}

/** AI (paid) or template (free week 1) content for one child-week. Uses the literal placeholder {{name}} for the child's name. */
export interface WeekContent {
  source: 'ai' | 'template';
  /** 4 to 8 short pages for a little book. icons (optional, parallel to pages): the theme icon id from themes.ts
   *  pictured on each page, a thing that page names; null for a page with no picture. Missing on older cached
   *  content, where the little book matches a picture from each page's words. */
  story: {
    title: string;
    pages: string[];
    icons?: (string | null)[];
    /** Big picture book (story v2): the scene id from scenes.ts pictured on each page, parallel to pages. When every
     *  scene has reviewed art (sceneArt.json) the week prints the big book; otherwise the little book with icons. */
    scenes?: string[];
    /** The ready story path from scenes.ts the scenes came from, when one was used. */
    pathId?: string;
  };
  /** op '+': answer = a + b. op '-': answer = a - b. op 'compare': "which is more?", answer = the larger of a and b.
   *  icon (added in Part A, optional): a theme icon id from themes.ts to picture the problem; matched from the text when missing. */
  wordProblems: { text: string; a: number; b: number; op: '+' | '-' | 'compare'; answer: number; icon?: string }[];
  tracingSentence: string;
  parentNote: { teaches: string; why: string; activities: string[] };
}

// ---------- Added by Part B (accounts, storage, AI). New types only; nothing above changed. ----------

/** Per-family usage counters kept in the family doc. */
export interface FamilyUsage {
  month: string;                          // "YYYY-MM" the generation count belongs to
  generations: number;                    // AI generations this month, all children together
  redos: Record<string, number>;          // "childId:weekIndex" -> redos used (max 2 each)
}

/** What the server stores per paying family (private Vercel Blob), keyed by a hash of the member email. No names. */
export interface FamilyDoc {
  children: ChildProfile[];
  plans: Record<string, ChildPlan>;       // childId -> plan
  checkIns: CheckIn[];
  content: Record<string, WeekContent>;   // "childId:weekIndex" -> cached content
  contentFor?: Record<string, string>;    // "childId:weekIndex" -> "level:baseWeek:theme[:math][:r]" the content was made for (a check-in can shift weeks)
  usage: FamilyUsage;
  weekly?: FamilyWeekly;
  mail?: FamilyMail;
}

/** The weekly routine (src/lib/program/weekly.ts): which weeks were opened and when each child's week last moved. Dates are YYYY-MM-DD, Chicago. */
export interface FamilyWeekly {
  opened: Record<string, string>;         // "childId:weekIndex" -> the day a parent first printed or opened it
  moved: Record<string, { on: string; auto: boolean }>; // childId -> when the current week last changed, and whether we moved it
  checked: string;                        // the Monday this family's plans were last looked at
}
/** The Monday email: off when the parent stopped it; quiet counts emails in a row with nothing opened in between. */
export interface FamilyMail { off?: boolean; last?: string; quiet?: number }

/** Response of GET and POST /api/program/family. */
export interface FamilyResponse {
  children: ChildProfile[];
  plans: Record<string, ChildPlan>;
  checkIns: CheckIn[];
  cached: string[];                       // "childId:weekIndex" keys with saved content
  redos: Record<string, number>;
  limits: { maxChildren: number; redosPerWeek: number };
  /** childId -> last week's number, when the plan moved on by itself and that week has no check-in yet. */
  checkInDue: Record<string, number>;
}

/** Response of POST /api/program/week. */
export interface WeekResponse {
  content: WeekContent;
  cached: boolean;                        // true when it came from the family's saved content
  redosLeft: number;
  /** redo-limit: no redos left; not-yet: AI story is made when the plan reaches this week (template for now);
   *  limit: a monthly cap was reached (template); fallback: the AI was unavailable (template, not saved). */
  note?: 'redo-limit' | 'not-yet' | 'limit' | 'fallback';
}
