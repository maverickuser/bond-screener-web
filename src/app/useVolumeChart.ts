// The liquidity chart's state (decision 0007): which series is asked for, its call's state and the
// last answer, kept while another query loads. Used by the bond page and the list's chart dialog.
import { useEffect, useState } from 'react';
import type { LiquidityChartProps } from '../components/LiquidityChart';
import { DEFAULT_CHART } from '../domain/chartQuery';
import type { VolumesView } from '../domain/viewTypes';
import type { AppDeps } from './deps';

/**
 * useVolumeChart asks for the series of `isin` once `enabled`, again on every new choice and on
 * retry, and returns the chart's props except the issuer's bond count.
 */
export function useVolumeChart(
  deps: AppDeps,
  isin: string,
  enabled: boolean,
): Omit<LiquidityChartProps, 'issuerBondCount'> {
  const [query, setQuery] = useState(DEFAULT_CHART);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<LiquidityChartProps['status']>('loading');
  const [volumes, setVolumes] = useState<VolumesView | null>(null);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const controller = new AbortController();
    setStatus('loading');
    deps.client.getVolumes({ isin, ...query }, controller.signal).then(
      (answer) => {
        if (!controller.signal.aborted) {
          setVolumes(answer);
          setStatus('loaded');
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setStatus('error');
        }
      },
    );
    return () => {
      controller.abort();
    };
  }, [deps, isin, query, attempt, enabled]);

  return {
    query,
    status,
    volumes,
    onChange: setQuery,
    onRetry: () => {
      setAttempt((count) => count + 1);
    },
  };
}
