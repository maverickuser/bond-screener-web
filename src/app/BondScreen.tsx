// The bond page's wiring (decision 0006): one details call per number of bonds, the latest one
// winning, and one list call for the issuer's bonds. The API works out every amount; the page sends
// the number of bonds as typed once it is a whole number from 1 to 10,000.
import { useEffect, useState } from 'react';
import { ApiError } from '../api/errors';
import { BondPage, type BondPageStatus } from '../components/BondPage';
import { LiquidityChart } from '../components/LiquidityChart';
import { parseQuantity } from '../domain/bondPage';
import { emptyFilters } from '../domain/filters';
import { DEFAULT_VOLUME_PERIOD } from '../domain/volumePeriod';
import type { BondDetailView, BondPageView, BondPositionView } from '../domain/viewTypes';
import { loadPreferences } from '../state/preferences';
import type { ListContext } from '../state/url';
import type { AppDeps } from './deps';
import { useVolumeChart } from './useVolumeChart';

/** QUANTITY_DEBOUNCE_MS is how long the page waits after the last keystroke before asking again. */
export const QUANTITY_DEBOUNCE_MS = 300;

/** BondScreenProps are the page's dependencies, the ISIN its URL names and the reader's list. */
export interface BondScreenProps {
  readonly deps: AppDeps;
  readonly isin: string;
  /** list is the list the URL carries (decision 0018), or null for a bare bond link. */
  readonly list?: ListContext | null;
}

/** BondScreen loads the bond's details for the number of bonds asked, then its issuer's bonds. */
export function BondScreen({ deps, isin, list = null }: BondScreenProps) {
  const [quantityText, setQuantityText] = useState('1');
  const [quantity, setQuantity] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<BondPageStatus>('loading');
  const [detail, setDetail] = useState<BondDetailView | null>(null);
  const [issuerBonds, setIssuerBonds] = useState<BondPageView | null>(null);
  const [issuerFailed, setIssuerFailed] = useState(false);
  const [issuerAttempt, setIssuerAttempt] = useState(0);
  const [position, setPosition] = useState<BondPositionView | null>(null);
  const issuerName = detail?.bond.issuerName ?? null;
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

  const found = detail !== null;
  // The chart is asked for once the bond is known, so an ISIN outside the universe sends one call
  const chart = useVolumeChart(deps, isin, found);

  // One position call once the bond is known, only for a reader who came from a list. Previous and
  // Next are a convenience, so a failed call shows nothing.
  useEffect(() => {
    if (!found || list === null) {
      return undefined;
    }
    const controller = new AbortController();
    const { filters, sort } = list;
    const { volumePeriod } = loadPreferences(deps.store);
    deps.client.getPosition({ isin, filters, sort, volumePeriod }, controller.signal).then(
      (answer) => {
        if (!controller.signal.aborted) {
          setPosition(answer);
        }
      },
      () => {},
    );
    return () => {
      controller.abort();
    };
  }, [deps, isin, list, found]);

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
      listQuery={list?.query}
      position={position}
      issuerBonds={issuerBonds}
      issuerFailed={issuerFailed}
      onIssuerRetry={() => {
        setIssuerAttempt((count) => count + 1);
      }}
      copyText={deps.copyText}
      liquidity={
        <LiquidityChart
          {...chart}
          issuerBondCount={issuerName === null ? null : (detail?.trading.issuerBondCount ?? null)}
        />
      }
    />
  );
}
