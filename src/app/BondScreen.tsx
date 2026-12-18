// The bond page's wiring (decision 0006): one details call per number of bonds, the latest one
// winning, and one list call for the issuer's bonds. The API works out every amount; the page sends
// the number of bonds as typed once it is a whole number from 1 to 10,000.
import { useEffect, useState } from 'react';
import { ApiError } from '../api/errors';
import { BondPage, type BondPageStatus } from '../components/BondPage';
import { parseQuantity } from '../domain/bondPage';
import { emptyFilters } from '../domain/filters';
import { DEFAULT_VOLUME_PERIOD } from '../domain/volumePeriod';
import type { BondDetailView, BondPageView } from '../domain/viewTypes';
import type { AppDeps } from './deps';

/** QUANTITY_DEBOUNCE_MS is how long the page waits after the last keystroke before asking again. */
export const QUANTITY_DEBOUNCE_MS = 300;

/** BondScreenProps are the page's dependencies and the ISIN its URL names. */
export interface BondScreenProps {
  readonly deps: AppDeps;
  readonly isin: string;
}

/** isAbort reports whether an error is the abort of a superseded call. */
function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** BondScreen loads the bond's details for the number of bonds asked, then its issuer's bonds. */
export function BondScreen({ deps, isin }: BondScreenProps) {
  const [quantityText, setQuantityText] = useState('1');
  const [quantity, setQuantity] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<BondPageStatus>('loading');
  const [detail, setDetail] = useState<BondDetailView | null>(null);
  const [issuerBonds, setIssuerBonds] = useState<BondPageView | null>(null);
  const issuerName = detail?.bond.issuerName ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    deps.client.getBondDetail({ isin, quantity }, controller.signal).then(
      (answer) => {
        setDetail(answer);
        setStatus('loaded');
      },
      (error: unknown) => {
        if (isAbort(error)) {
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
      .then(setIssuerBonds, () => {
        // The section keeps its loading line; the rest of the page is unaffected
      });
    return () => {
      controller.abort();
    };
  }, [deps, issuerName]);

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
      copyText={deps.copyText}
    />
  );
}
