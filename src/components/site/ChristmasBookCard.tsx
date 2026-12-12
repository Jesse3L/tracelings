import { useEffect, useState } from 'preact/hooks';
import { useMember } from '../../lib/member';
import { COLORING_BOOKS, christmasSeason, ownedBookToken } from '../../lib/coloringBook';

/**
 * Nov 1 to Dec 25, on the Christmas, winter and holiday coloring pages: the two $5 Christmas books, shown before the
 * download instead of after it. The coloring book leads (these visitors came to color); the personalized storybook
 * is the second line. Buyers and members get a link to open their book instead.
 */
export default function ChristmasBookCard({ thumbs, count, compact = false }: { thumbs: { src: string; alt: string }[]; count: number; compact?: boolean }) {
  const book = COLORING_BOOKS.christmas;
  const member = useMember();
  const [owned, setOwned] = useState(false);
  const [season, setSeason] = useState(true);
  useEffect(() => { setOwned(Boolean(ownedBookToken(book.id))); setSeason(christmasSeason()); }, []);
  if (!season) return null;

  const has = owned || (member.loaded && member.member);
  const [a, b] = thumbs;

  return (
    <aside class={`table-band rounded-[20px] ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'} grid gap-5 grid-cols-[minmax(0,1fr)] min-[460px]:grid-cols-[96px_minmax(0,1fr)] ${compact ? '' : 'sm:grid-cols-[150px_minmax(0,1fr)]'} items-center`} aria-label="Christmas coloring book">
      <a href={book.path} class="relative hidden min-[460px]:block aspect-[4/5]" tabindex={-1} aria-hidden="true">
        <img src={b.src} alt="" width="440" height="584" loading="lazy" class="absolute left-0 top-0 w-[74%] rotate-[-6deg] rounded-[4px] border border-sheet-edge bg-sheet shadow-thumb" />
        <img src={a.src} alt="" width="440" height="584" loading="lazy" class="absolute right-0 bottom-0 w-[74%] rotate-[4deg] rounded-[4px] border border-sheet-edge bg-sheet shadow-thumb" />
      </a>
      <div class="min-w-0">
        {has ? (
          <>
            <p class="text-[1.125rem] font-bold leading-snug text-ink">{owned ? 'You have the Christmas coloring book' : 'Your membership includes the Christmas coloring book'}</p>
            <p class="mt-1 text-[15px] leading-snug text-body-ink">Download every page in one PDF with a name on the cover, or tap “Color on screen” on any Christmas page.</p>
            <a href={book.path} class="btn-pencil mt-3 inline-block px-4 py-2.5 text-[15px]" data-cta="xmas-card-open">Open my coloring book</a>
          </>
        ) : (
          <>
            <p class="text-[1.125rem] font-bold leading-snug text-ink">Get {count} Christmas pages as one coloring book for $5</p>
            <p class="mt-1 text-[15px] leading-snug text-body-ink">
              Santa, reindeer, gingerbread and snowmen in one PDF, with your child’s name on the cover. Kids can color it on the iPad too.
            </p>
            <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={book.path} class="btn-pencil inline-block px-4 py-2.5 text-[15px]" data-cta="xmas-card-coloring-book">See the coloring book</a>
              <a href="/personalized-christmas-book/" class="text-[15px] text-link underline underline-offset-2" data-cta="xmas-card-storybook">Or a Christmas story starring your child, $5</a>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
