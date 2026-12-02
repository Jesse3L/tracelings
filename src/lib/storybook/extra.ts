// New storybooks added after launch (the Storybook Club promises new stories every month). A monthly scheduled task
// appends here: each story uses scenes that already have art in an existing theme (src/lib/program/scenes.ts and
// public/program/scenes/<theme>/) or in a seasonal set (like christmas.ts). Same rules as every book: each page's
// words are true of its picture (`shows`), the cast keeps its names, {{name}} only talks, spots, points, claps or
// cheers, Pre-K pages 1 to 2 sentences and at most 14 words, Kindergarten 1 to 3 sentences and at most 30 words,
// no em dashes. Check with: npx tsx scripts/check-storybooks.mts
import type { ThemeId } from '../program/types';

export interface ExtraStory {
  theme: ThemeId;
  id: string;                 // unique within the theme, not an existing program path id
  title: string;
  level: 'pre-k' | 'kindergarten';
  added: string;              // YYYY-MM-DD, shows a "New" badge for 45 days
  cover?: string;             // scene id; default: a whole-cast happy scene
  pages: [scene: string, text: string][];
}

export const EXTRA_STORIES: ExtraStory[] = [
  {
    theme: 'dinosaurs', id: 'big-dig', title: "Stomp's Big Dig", level: 'kindergarten', added: '2026-12-02',
    pages: [
      ['open-den', 'Stomp the T-rex peeks out of his rock den. Ferns grow by the door. "Come and dig with me, {{name}}!" says Stomp.'],
      ['exp-walk', 'Stomp walks down the path with Tops the triceratops. Step, step, step! Their footprints make a long line behind them.'],
      ['exp-ferns', 'Tops pushes into the tall ferns. Peek! Only his face and his three horns stick out.'],
      ['find-bone', 'Stomp kicks the sand. Kick, kick! The end of a big bone sticks up out of the ground.'],
      ['prob-too-big', 'Stomp hugs the bone and tugs. But the bone is longer than Stomp, and it will not move. Big bone, big bone, how will you go?'],
      ['try-push', 'Stomp pushes the bone with his head. It slides just a bit in the sand. Big bone, big bone, how will you go?'],
      ['help-carry', '"Dot can carry it!" says {{name}}. Dot the long-neck dinosaur carries the bone on her back. Stomp and Tops walk beside her.'],
      ['solve-bone-den', 'Now the big bone is at the rock den. Stomp, Dot and Tops stand beside it. Big bone, big bone, you are home!'],
      ['cel-dance', 'Stomp, Dot and Tops dance in a circle on the grass. Stomp, stomp, hop! {{name}} claps and cheers.'],
      ['rest-stars', 'At night, the friends lie on the hill. They look up at the moon and lots of stars.'],
      ['end-hug', 'Stomp and Tops hug, and Dot bends her long neck over them. Good night, {{name}}!'],
    ],
  },
  {
    theme: 'unicorns', id: 'rain-garden', title: 'Drip, Drop, Flowers!', level: 'pre-k', added: '2026-12-02', cover: 'cel-crowns',
    pages: [
      ['open-friends', 'Puff the unicorn, Bun the bunny and Fluff the cloud smile at {{name}}.'],
      ['exp-flowers', 'Bun sniffs a big flower. Sniff, sniff, sniff!'],
      ['find-garden', 'Puff and Bun find a little garden. The flowers are so tall!'],
      ['prob-droopy', 'Oh no! The ground is dry, and the flowers droop down low.'],
      ['try-bucket', 'Puff and Bun carry water, but the bucket has a hole. Drip, drop, drip!'],
      ['help-fluff-rain', '{{name}} has an idea: "Fluff can make rain!" Drip, drop, drip!'],
      ['solve-flowers', 'Now the flowers are wet, and they stand up tall. Yes!'],
      ['cel-dance', 'Puff and Bun dance in the flowers. {{name}} cheers!'],
    ],
  },
];
