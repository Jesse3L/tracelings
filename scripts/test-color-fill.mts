// Tap-to-fill for "Color on screen": fills stop at the lines, grow a little under them, and never cross into the
// next space. No browser needed.   npx tsx scripts/test-color-fill.mts
import { floodFill } from '../src/components/ColorOnScreen.tsx';

let pass = 0, fail = 0;
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// 20x10 page: a 3px vertical line at x = 9..11 splits it into a left and a right space.
const w = 20, h = 10;
const mask = new Uint8Array(w * h);
for (let y = 0; y < h; y++) for (let x = 9; x <= 11; x++) mask[y * w + x] = 1;
const data = new Uint8ClampedArray(w * h * 4).fill(255);
const px = (x: number, y: number) => Array.from(data.slice((y * w + x) * 4, (y * w + x) * 4 + 3));

const n = floodFill(data, mask, w, h, 2, 5, [255, 0, 0], 1);
ok(n === 9 * h + h, `fills the left space plus one pixel under the line (${n})`);
ok(JSON.stringify(px(0, 0)) === '[255,0,0]' && JSON.stringify(px(8, 9)) === '[255,0,0]', 'left space is red');
ok(JSON.stringify(px(9, 4)) === '[255,0,0]', 'grows one pixel under the line');
ok(JSON.stringify(px(10, 4)) === '[255,255,255]', 'does not grow past the set amount');
ok(JSON.stringify(px(15, 4)) === '[255,255,255]', 'right space untouched');
ok(floodFill(data, mask, w, h, 10, 5, [0, 0, 255]) === 0, 'tapping a line fills nothing');
ok(floodFill(data, mask, w, h, -1, 5, [0, 0, 255]) === 0 && floodFill(data, mask, w, h, 25, 5, [0, 0, 255]) === 0, 'outside the page fills nothing');
const m2 = floodFill(data, mask, w, h, 15, 5, [0, 0, 255], 0);
ok(m2 === 8 * h && JSON.stringify(px(19, 9)) === '[0,0,255]' && JSON.stringify(px(2, 2)) === '[255,0,0]', 'second space fills blue, first stays red');
ok(floodFill(data, mask, w, h, 2, 5, [0, 255, 0], 0) === 9 * h, 'refilling a colored space recolors it');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
