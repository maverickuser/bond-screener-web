// The bond page's wiring (decision 0006): one details call per number of bonds, the latest one
// winning, and one list call for the issuer's bonds. The API works out every amount; the page sends
// the number of bonds as typed once it is a whole number from 1 to 10,000.
import { useEffect, useState } from 'react';
import { ApiError } from '../api/errors';
import { BondPage, type BondPageStatus } from '../components/BondPage';
import { DEFAULT_CHART, LiquidityChart, type ChartQuery } from '../components/LiquidityChart';
import { parseQuantity } from '../domain/bondPage';
import { emptyFilters } from '../domain/filters';
import { DEFAULT_VOLUME_PERIOD } from '../domain/volumePeriod';
import type { BondDetailView, BondPageView, VolumesView } from '../domain/viewTypes';
import type { AppDeps } from './deps';

/** QUANTITY_DEBOUNCE_MS is how long the page waits after the last keystroke before asking again. */
export const QUANTITY_DEBOUNCE_MS = 300;

/** BondScreenProps are the page's dependencies and the ISIN its URL names. */
export interface BondScreenProps {
  readonly deps: AppDeps;
  readonly isin: string;
}

/** BondScreen loads the bond's details for the number of bonds asked, then its issuer's bonds. */
export function BondScreen({ deps, isin }: BondScreenProps) {
  const [quantityText, setQuantityText] = useState('1');
  const [quantity, setQuantity] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<BondPageStatus>('loading');
  const [detail, setDetail] = useState<BondDetailView | null>(null);
  const [issuerBonds, setIssuerBonds] = useState<BondPageView | null>(null);
  const [issuerFailed, setIssuerFailed] = useState(false);
  const [issuerAttempt, setIssuerAttempt] = useState(0);
  const issuerName = detail?.bond.issuerName ?? null;
  const [chart, setChart] = useState<ChartQuery>(DEFAULT_CHART);
  const [chartAttempt, setChartAttempt] = useState(0);
  const [chartStatus, setChartStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [volumes, setVolumes] = useState<VolumesView | null>(null);
  const found = detail !== null;

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    deps.client.getBondDetail({ isin, quantity }, controller.signal).then(
      (answer) => {
        // A replaced call's answer, or its failure, never overwrites the latest one
        if (controller.signal.aborted) {
          return;
        }
        setDetail(answer);
        setStatus('loaded');
      },
      (error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setStatus(error instanceof ApiError && error.status === 404 ? 'notFound' : 'error');
      },
    );
    return () => {
      controller.abort();
    };
  }, [deps, isin, quantity, attempt]);

  useEffect(() => {
    if (issuerName === null) {
      return undefined;
    }
    const controller = new AbortController();
    setIssuerFailed(false);
    deps.client
      .listBonds(
        {
          filters: { ...emptyFilters(), issuers: [issuerName], includeMatured: true },
          sort: { key: 'maturity', order: 'asc' },
          volumePeriod: DEFAULT_VOLUME_PERIOD,
          mode: { kind: 'bonds' },
        },
        controller.signal,
      )
      .then(
        (answer) => {
          if (!controller.signal.aborted) {
            setIssuerBonds(answer);
          }
        },
        () => {
          if (!controller.signal.aborted) {
            setIssuerFailed(true);
          }
        },
      );
    return () => {
      controller.abort();
    };
  }, [deps, issuerName, issuerAttempt]);

  // The chart is asked for once the bond is known, so an ISIN outside the universe sends one call
  useEffect(() => {
    if (!found) {
      return undefined;
    }
    const controller = new AbortController();
    setChartStatus('loading');
    deps.client.getVolumes({ isin, ...chart }, controller.signal).then(
      (answer) => {
        if (!controller.signal.aborted) {
          setVolumes(answer);
          setChartStatus('loaded');
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setChartStatus('error');
        }
      },
    );
    return () => {
      controller.abort();
    };
  }, [deps, isin, chart, chartAttempt, found]);

  useEffect(() => {
    const parsed = parseQuantity(quantityText);
    if (parsed === null) {
      return undefined;
    }
    const timer = deps.timers.setTimeout(() => {
      setQuantity(parsed);
    }, QUANTITY_DEBOUNCE_MS);
    return () => {
      deps.timers.clearTimeout(timer);
    };
  }, [deps, quantityText]);

  return (
    <BondPage
      isin={isin}
      status={status}
      detail={detail}
      quantityText={quantityText}
      quantityValid={parseQuantity(quantityText) !== null}
      onQuantityChange={setQuantityText}
      onRetry={() => {
        setAttempt((count) => count + 1);
      }}
      issuerBonds={issuerBonds}
      issuerFailed={issuerFailed}
      onIssuerRetry={() => {
        setIssuerAttempt((count) => count + 1);
      }}
      copyText={deps.copyText}
      liquidity={
        <LiquidityChart
          query={chart}
          status={chartStatus}
          volumes={volumes}
          issuerBondCount={issuerName === null ? null : (detail?.trading.issuerBondCount ?? null)}
          onChange={setChart}
          onRetry={() => {
            setChartAttempt((count) => count + 1);
          }}
        />
      }
    />
  );
}
