// Which coloring collections show the Christmas book card, and the two thumbnails it uses (build time only).
import { getCollections } from './coloring-data';
import { COLORING_BOOKS } from './coloringBook';

export const XMAS_CARD_COLLECTIONS = ['christmas-coloring-pages', 'winter-coloring-pages', 'holiday-coloring-pages'];

export function christmasCardProps() {
  const book = COLORING_BOOKS.christmas;
  const all = getCollections();
  const pages = book.collections.flatMap((s) => all.find((c) => c.slug === s)?.pages ?? []);
  const find = (slug: string) => pages.find((p) => p.slug === slug) ?? pages[0];
  return {
    count: pages.length,
    thumbs: [find('santa-claus-coloring-page'), find('gingerbread-man-coloring-page')].map((p) => ({ src: p.thumb, alt: p.alt })),
  };
}
