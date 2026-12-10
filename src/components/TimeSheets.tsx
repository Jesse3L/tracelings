import SimpleSheets from './SimpleSheets';
import { CLOCK_KINDS, CLOCK_LEVELS, buildClockPage } from '../lib/clocks';

/** Telling time worksheet maker: read the clock, draw the hands, match the times. */
export default function TimeSheets() {
  return <SimpleSheets tool="Telling time" file="telling-time" source="telling-time" kinds={CLOCK_KINDS} levels={CLOCK_LEVELS} levelLegend="Times" build={buildClockPage} />;
}
