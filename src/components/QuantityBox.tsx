// The number-of-bonds box between − and + buttons, used by a row's Cash flow and the bond page's
// Cash flows. The buttons step the box natively (`stepDown`, `stepUp`) and report its new text.
import { useId, useRef } from 'react';
import { MAX_QUANTITY } from '../domain/bondPage';
import { formatNumber } from '../domain/format';

/** QUANTITY_HINT explains the box when its text is not a number the API accepts. */
export const QUANTITY_HINT = `Enter a whole number of bonds from 1 to ${formatNumber(MAX_QUANTITY)}.`;

/** QuantityBoxProps hold the box's text as typed, whether it is valid, and its change handler. */
export interface QuantityBoxProps {
  readonly quantityText: string;
  readonly quantityValid: boolean;
  readonly onQuantityChange: (text: string) => void;
}

/** QuantityBox renders the labelled box, its two buttons and, for a bad number, the hint. */
export function QuantityBox({ quantityText, quantityValid, onQuantityChange }: QuantityBoxProps) {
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
    <>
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
          {QUANTITY_HINT}
        </p>
      )}
    </>
  );
}
