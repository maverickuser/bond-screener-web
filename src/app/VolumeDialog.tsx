// The chart dialog's wiring: the volume series of the bond whose figure was chosen.
import { ChartDialog } from '../components/ChartDialog';
import { LiquidityChart } from '../components/LiquidityChart';
import { bondCellText } from '../domain/cells';
import type { BondView } from '../domain/viewTypes';
import type { AppDeps } from './deps';
import { useVolumeChart } from './useVolumeChart';

/** VolumeDialog renders the dialog for `bond` with its chart. */
export function VolumeDialog({
  deps,
  bond,
  onClose,
}: {
  readonly deps: AppDeps;
  readonly bond: BondView;
  readonly onClose: () => void;
}) {
  const chart = useVolumeChart(deps, bond.isin, true);
  return (
    <ChartDialog title={`${bondCellText('bond', bond)} · ${bond.isin}`} onClose={onClose}>
      {/* The list does not know how many bonds the issuer has, so the choice names no count */}
      <LiquidityChart {...chart} issuerBondCount={bond.issuerName === null ? null : 'all'} />
    </ChartDialog>
  );
}
