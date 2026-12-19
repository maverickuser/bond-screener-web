// The Cash flow section of a bond's row detail (decision 0008, the reference design's row
// expansion): a closed disclosure, "Cash flow: Every payment until maturity", that asks for the
// payments once opened, with a number-of-bonds box between − and + buttons, then the purchase rows
// and "In plain words" (decision 0012). Every amount and total is the API's, for the number of
// bonds asked; nothing is computed here.
import { useId, useRef } from 'react';
import { MAX_QUANTITY } from '../domain/bondPage';
import { formatDate, formatNumber, formatRupees } from '../domain/format';
import type { AmountsView, BondDetailView } from '../domain/viewTypes';
import { PurchaseSummary } from './PurchaseSummary';

/** RowCashFlowStatus is the payments call's state: not asked yet, loading, loaded or failed. */
export type RowCashFlowStatus = 'idle' | 'loading' | 'loaded' | 'error';

/** RowCashFlowProps hold the last answer, the number-of-bonds box and the handlers. */
export interface RowCashFlowProps {
  readonly status: RowCashFlowStatus;
  /** detail is the last answer, kept while another number of bonds loads. */
  readonly detail: BondDetailView | null;
  readonly quantityText: string;
  readonly quantityValid: boolean;
  readonly onQuantityChange: (text: string) => void;
  /** onOpen is called each time the section opens; the first call asks for the payments. */
  readonly onOpen: () => void;
  readonly onRetry: () => void;
}

/** ROW_QUANTITY_HINT explains the box when its text is not a number the API accepts. */
export const ROW_QUANTITY_HINT = `Enter a whole number of bonds from 1 to ${formatNumber(MAX_QUANTITY)}.`;

/** Amounts renders the interest, principal and total cells as sent. */
function Amounts({ amounts }: { readonly amounts: AmountsView }) {
  return (
    <>
      <td>{formatRupees(amounts.interest)}</td>
      <td>{formatRupees(amounts.principal)}</td>
      <td>{formatRupees(amounts.total)}</td>
    </>
  );
}

/** Payments renders the answer: the payments for the number of bonds and their total, or a note. */
function Payments({ detail, busy }: { readonly detail: BondDetailView; readonly busy: boolean }) {
  const flows = detail.cashFlows;
  if (flows.payments.length === 0) {
    return <p>No future payment on record.</p>;
  }
  return (
    <div className="row-cash-flows" tabIndex={0} role="region" aria-label="Payments">
      <table className="row-cash-table" aria-busy={busy}>
        <caption className="visually-hidden">
          Payments due after {formatDate(detail.asOfDate)} for {formatNumber(flows.quantity)}{' '}
          {flows.quantity === 1 ? 'bond' : 'bonds'}
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Interest</th>
            <th scope="col">Principal</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {flows.payments.map((payment, index) => (
            <tr key={`${payment.dueDate}-${payment.kind}-${index}`}>
              <td>{formatDate(payment.dueDate)}</td>
              <Amounts amounts={payment.forQuantity} />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total of these payments</th>
            <Amounts amounts={flows.totalForQuantity} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/**
 * RowCashFlow renders the closed disclosure. Opening it calls onOpen. Inside, the number-of-bonds
 * box sits between − and + buttons, which step the box natively (`stepDown`, `stepUp`) and report
 * its new text; then the payments, a loading line, or the error with Try again.
 */
export function RowCashFlow(props: RowCashFlowProps) {
  const { status, detail, quantityText, quantityValid, onQuantityChange } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();

  /** step moves the box one bond down or up within its bounds, as its own arrows would. */
  function step(direction: 'down' | 'up'): void {
    const input = inputRef.current;
    if (input === null) {
      return;
    }
    if (direction === 'down') {
      input.stepDown();
    } else {
      input.stepUp();
    }
    onQuantityChange(input.value);
  }

  return (
    <details
      className="row-cash-flow"
      onToggle={(event) => {
        if (event.currentTarget.open) {
          props.onOpen();
        }
      }}
    >
      <summary>
        <span className="row-cash-flow-title">Cash flow</span>{' '}
        <span className="row-cash-flow-hint">Every payment until maturity</span>
      </summary>
      <div className="row-cash-flow-body">
        <div className="row-quantity">
          <label htmlFor={inputId}>Number of bonds</label>
          <button
            type="button"
            aria-label="One bond fewer"
            onClick={() => {
              step('down');
            }}
          >
            −
          </button>
          <input
            id={inputId}
            ref={inputRef}
            type="number"
            inputMode="numeric"
            min="1"
            max={String(MAX_QUANTITY)}
            step="1"
            value={quantityText}
            aria-invalid={!quantityValid}
            aria-describedby={quantityValid ? undefined : hintId}
            onChange={(event) => {
              onQuantityChange(event.target.value);
            }}
          />
          <button
            type="button"
            aria-label="One bond more"
            onClick={() => {
              step('up');
            }}
          >
            +
          </button>
        </div>
        {!quantityValid && (
          <p className="row-quantity-hint" id={hintId}>
            {ROW_QUANTITY_HINT}
          </p>
        )}
        {status === 'error' && (
          <p className="paging-error" role="alert">
            The payments could not be loaded.{' '}
            <button type="button" onClick={props.onRetry}>
              Try again
            </button>
          </p>
        )}
        {detail === null ? (
          status !== 'error' && (
            <p className="list-busy" role="status">
              Loading the payments…
            </p>
          )
        ) : (
          <>
            <Payments detail={detail} busy={status === 'loading'} />
            <PurchaseSummary detail={detail} heading="h2" />
            <p className="row-cash-note">
              Payments are from the bond&apos;s schedule with NSDL, before tax and brokerage.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
