import SimpleSheets from './SimpleSheets';
import { MONEY_KINDS, MONEY_LEVELS, buildMoneyPage } from '../lib/money';

/** Money worksheet maker: count the coins, match the amount, which is more. */
export default function MoneySheets() {
  return <SimpleSheets tool="Money" file="money" source="money" kinds={MONEY_KINDS} levels={MONEY_LEVELS} levelLegend="Coins" build={buildMoneyPage} />;
}
