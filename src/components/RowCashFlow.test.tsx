// U-WEB-27 (decision 0008): the row detail's Cash flow section is closed until opened, steps the
// number of bonds natively and shows the API's payments and total, a loading line or the error.
// U-WEB-28 (decision 0012): under the payments, the "For N bonds" list and "In plain words".
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BondDetailView, BondView } from '../domain/viewTypes';
import { QUANTITY_HINT as ROW_QUANTITY_HINT } from './QuantityBox';
import { RowCashFlow, type RowCashFlowProps } from './RowCashFlow';

afterEach(() => {
  cleanup();
});

const BOND = {
  isin: 'INE001A07AB1',
  issuerName: 'Example Finance Limited',
  redemptionDate: '2028-06-08',
  timeToMaturity: { value: 2.5, unit: 'YEARS' },
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: null, faceValue: 1000, tradedVolume: null },
} as unknown as BondView;

const DETAIL: BondDetailView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  volumePeriod: '1M',
  bond: BOND,
  lastTradeAgeDays: 1,
  priceStale: false,
  thinlyTraded: false,
  outstandingFaceValue: null,
  issueDate: null,
  yieldToMaturity: {
    status: 'AVAILABLE',
    reason: null,
    priceDate: '2026-11-27',
    priceAgeDays: 1,
    settlementDate: '2026-11-30',
    cleanPrice: 1000,
    accruedInterest: 12.5,
    dirtyPrice: 1012.5,
    vwapPrice: 1001.25,
    streetYieldCompounding: 'YEARLY',
    priceBasis: 'CLEAN',
    priceBasisSource: 'SOURCE',
    xirr: { value: 0.0769, percent: 7.69, reason: null },
    streetYield: { value: 0.0751, percent: 7.51, reason: null },
    vwapYield: { value: 0.0762, percent: 7.62, reason: null },
    calculationVersion: 1,
    computedAt: '2026-12-21T06:00:00Z',
  },
  names: { bondName: null, bseShortName: null, formerIssuerNames: [] },
  issuer: {
    cin: null,
    sharesListed: 'NOT_KNOWN',
    nature: null,
    industry: { macro: null, sector: null, industry: null, basicIndustry: null },
  },
  issue: {
    mode: null,
    scheduledOpeningDate: null,
    scheduledClosingDate: null,
    actualClosingDate: null,
  },
  tax: { taxFree: null, incomeTaxSection: null },
  guarantee: { status: null, guarantors: [] },
  redemption: { type: null, defaulted: null, callOption: null, putOption: null },
  securityCover: null,
  collateralAssets: [],
  trading: { issuerBondCount: null, periods: [] },
  cashFlows: {
    quantity: 2,
    payments: [
      {
        repair: null,
        dueDate: '2027-06-08',
        kind: 'INTEREST',
        perBond: { interest: 94, principal: 0, total: 94 },
        forQuantity: { interest: 188, principal: 0, total: 188 },
      },
      {
        repair: null,
        dueDate: '2028-06-08',
        kind: 'FULL_REDEMPTION',
        perBond: { interest: 94, principal: 1000, total: 1094 },
        forQuantity: { interest: 188, principal: 2000, total: 2188 },
      },
    ],
    totalPerBond: { interest: 188, principal: 1000, total: 1188 },
    totalForQuantity: { interest: 376, principal: 2000, total: 2376 },
    youPay: null,
    youReceive: 2376,
    youEarn: null,
    youGetBack: null,
  },
};

/** required returns a value the test expects to exist, and fails the test when it does not. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

/** renderFlow renders the section with a loaded answer, then `props` over it, and its handlers. */
function renderFlow(props: Partial<RowCashFlowProps> = {}) {
  const handlers = { onQuantityChange: vi.fn(), onOpen: vi.fn(), onRetry: vi.fn() };
  const view = render(
    <RowCashFlow
      status="loaded"
      detail={DETAIL}
      quantityText="2"
      quantityValid
      {...handlers}
      {...props}
    />,
  );
  return { ...view, ...handlers };
}

describe('U-WEB-27 the row Cash flow section (decision 0008)', () => {
  it('is closed with its title and hint, and asks for the payments when opened', () => {
    const { container, onOpen } = renderFlow({ status: 'idle', detail: null });
    const section = required(container.querySelector('details'));

    expect(section.open).toBe(false);
    expect(section.querySelector('summary')?.textContent).toBe(
      'Cash flow Every payment until maturity',
    );
    section.open = true;
    fireEvent(section, new Event('toggle'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    section.open = false;
    fireEvent(section, new Event('toggle'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows each payment and the total for the number of bonds as the API sent them', () => {
    renderFlow();

    const table = screen.getByRole('table');
    const rows = within(table)
      .getAllByRole('row')
      .map((row) => [...row.children].map((cell) => cell.textContent));
    expect(rows).toEqual([
      ['Date', 'Interest', 'Principal', 'Total'],
      ['8 Jun 2027', '₹188.00', '₹0.00', '₹188.00'],
      ['8 Jun 2028', '₹188.00', '₹2,000.00', '₹2,188.00'],
      ['Total of these payments', '₹376.00', '₹2,000.00', '₹2,376.00'],
    ]);
    expect(table.querySelector('caption')?.textContent).toBe(
      'Payments due after 28 Nov 2026 for 2 bonds',
    );
    expect(table.getAttribute('aria-busy')).toBe('false');
  });

  it('steps the box down and up natively and reports its text', () => {
    const { onQuantityChange } = renderFlow();

    fireEvent.click(screen.getByRole('button', { name: 'One bond more' }));
    expect(onQuantityChange).toHaveBeenLastCalledWith('3');
    // The handler is a mock, so the box keeps its stepped value: 3 steps down to 2
    fireEvent.click(screen.getByRole('button', { name: 'One bond fewer' }));
    expect(onQuantityChange).toHaveBeenLastCalledWith('2');
    fireEvent.change(screen.getByLabelText('Number of bonds'), { target: { value: '7' } });
    expect(onQuantityChange).toHaveBeenLastCalledWith('7');
  });

  it('explains an invalid number, and keeps the last answer while another loads', () => {
    renderFlow({ quantityText: '0', quantityValid: false, status: 'loading' });

    expect(screen.getByLabelText('Number of bonds').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(ROW_QUANTITY_HINT)).toBeTruthy();
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
  });

  it('says it is loading before the first answer, and offers Try again after a failure', () => {
    const { unmount } = renderFlow({ status: 'loading', detail: null });
    expect(screen.getByRole('status').textContent).toBe('Loading the payments…');
    unmount();

    const { onRetry } = renderFlow({ status: 'error', detail: null });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('The payments could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says so when no future payment is on record', () => {
    renderFlow({ detail: { ...DETAIL, cashFlows: { ...DETAIL.cashFlows, payments: [] } } });

    expect(screen.getByText('No future payment on record.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the purchase rows and "In plain words" under the payments, as sent', () => {
    const { container } = renderFlow();

    const list = screen.getByRole('heading', { level: 2, name: 'For 2 bonds' });
    expect(list.nextElementSibling?.getAttribute('aria-labelledby')).toBe(list.id);
    const rows = [...container.querySelectorAll('.purchase-rows > div')].map((row) => [
      row.querySelector('dt')?.textContent,
      row.querySelector('dd')?.textContent,
    ]);
    expect(rows).toEqual([
      ['You pay', 'Not on record: no trade price'],
      ['Total you receive', '₹2,376.00'],
      ['You earn', 'Not on record'],
    ]);
    const words = screen.getByRole('region', { name: 'In plain words' });
    expect(within(words).getByRole('heading', { level: 2 }).textContent).toBe('In plain words');
    expect([...words.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'There is no trade price on record for this bond, so what you would pay today is not known.',
      'If you hold them until 8 Jun 2028, you receive ₹2,376.00 in all from the payments on record that are still due. Of that, ₹376.00 is interest and ₹2,000.00 is face value paid back.',
    ]);
  });

  it('shows the purchase rows and "In plain words" also when no payment is listed', () => {
    const flows = { ...DETAIL.cashFlows, payments: [], youReceive: null };
    renderFlow({ detail: { ...DETAIL, cashFlows: flows } });

    expect(screen.getByRole('heading', { name: 'For 2 bonds' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'In plain words' }).textContent).toContain(
      'No future payment of this bond is on record, so what you would receive is not known.',
    );
  });
});

describe('U-WEB-53 the row Cash flow with a repaired payment (decision 0021)', () => {
  it('labels the row, names the repairs in the caption and keeps the amounts as sent', () => {
    const [first, ...rest] = DETAIL.cashFlows.payments;
    renderFlow({
      detail: {
        ...DETAIL,
        bond: { ...BOND, scheduleNote: { status: 'REPAIRED', title: 't', text: 'x' } },
        cashFlows: {
          ...DETAIL.cashFlows,
          payments: [
            {
              ...required(first),
              repair: { type: 'CORRECTED', publishedInterest: 80, text: 'Why.' },
            },
            ...rest,
          ],
        },
      },
    });

    const table = document.querySelector('.row-cash-table');
    expect(table?.textContent).toContain('for 2 bonds, with the repairs marked');
    expect(table?.textContent).toContain('Corrected NSDL lists ₹80.00 per bond');
    expect(table?.textContent).toContain('₹2,376.00');
  });
});
