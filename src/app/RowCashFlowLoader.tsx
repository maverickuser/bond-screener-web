// The row detail's Cash flow wiring (decision 0008): nothing is asked until the section is first
// opened; then one details call per number of bonds, the latest one winning, as on the bond page.
// The API works out every amount; the row sends the number of bonds once it is a whole number from
// 1 to 10,000.
import { useEffect, useState } from 'react';
import { RowCashFlow, type RowCashFlowStatus } from '../components/RowCashFlow';
import { parseQuantity } from '../domain/bondPage';
import type { BondDetailView } from '../domain/viewTypes';
import { QUANTITY_DEBOUNCE_MS } from './BondScreen';
import type { AppDeps } from './deps';

/** RowCashFlowLoaderProps are the app's dependencies and the bond's ISIN. */
export interface RowCashFlowLoaderProps {
  readonly deps: AppDeps;
  readonly isin: string;
}

/** RowCashFlowLoader loads the bond's payments for the number of bonds asked, once opened. */
export function RowCashFlowLoader({ deps, isin }: RowCashFlowLoaderProps) {
  const [opened, setOpened] = useState(false);
  const [quantityText, setQuantityText] = useState('1');
  const [quantity, setQuantity] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<RowCashFlowStatus>('idle');
  const [detail, setDetail] = useState<BondDetailView | null>(null);

  useEffect(() => {
    if (!opened) {
      return undefined;
    }
    const controller = new AbortController();
    setStatus('loading');
    deps.client.getBondDetail({ isin, quantity }, controller.signal).then(
      (answer) => {
        // A replaced call's answer, or its failure, never overwrites the latest one
        if (!controller.signal.aborted) {
          setDetail(answer);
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
  }, [deps, isin, quantity, attempt, opened]);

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
    <RowCashFlow
      status={status}
      detail={detail}
      quantityText={quantityText}
      quantityValid={parseQuantity(quantityText) !== null}
      onQuantityChange={setQuantityText}
      onOpen={() => {
        setOpened(true);
      }}
      onRetry={() => {
        setAttempt((count) => count + 1);
      }}
    />
  );
}
