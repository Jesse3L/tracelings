import SimpleSheets from './SimpleSheets';
import { CUT_KINDS, CUT_LEVELS, CUT_THEMES, buildCutPage } from '../lib/cutAndPaste';

/** Cut and paste worksheet maker: sort by theme, count and paste, finish the pattern. New page changes the theme. */
export default function CutPasteSheets() {
  return <SimpleSheets tool="Cut and paste" file="cut-and-paste" source="cut-and-paste" kinds={CUT_KINDS} levels={CUT_LEVELS} levelLegend="Level" themes={CUT_THEMES()} build={buildCutPage} />;
}
