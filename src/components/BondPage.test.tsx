// U-WEB-25: the bond page (decision 0006) renders every section from the details answer as sent:
// the bar and section links, issue and maturity dates, the cover and collateral, the trading table,
// the cash flows for the number of bonds with their totals, and the issuer's bonds. U-WEB-28
// (decision 0012): the Cash flows section ends with the "For N bonds" list and "In plain words".
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { YieldReason } from '../domain/enums';
import type { BondDetailView, BondPageView, BondView } from '../domain/viewTypes';
import { BondPage, SECTIONS, type BondPageProps } from './BondPage';
import { QUANTITY_HINT } from './QuantityBox';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const BOND: BondView = {
  isin: 'INE831R08076',
  issuerName: 'ACME FINANCE',
  bseScripCode: null,
  rating: null,
  ratings: [],
  couponRate: { value: 8.94, unit: 'PERCENT' },
  incomePerLakhFaceValuePerYear: null,
  interestFrequency: 'YEARLY',
  structure: 'REGULAR',
  redemptionDate: '2029-06-08',
  timeToMaturity: { value: 2.5, unit: 'YEARS' },
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: 1001.5, faceValue: 1000, tradedVolume: 4 },
  tradedVolume: 4,
  backing: 'SECURED',
  repaymentPriority: 'SENIOR',
  issuerType: 'NON_PSU',
  defaultOnRecord: false,
  creditEnhanced: false,
  scheduleNote: null,
  ytm: { value: 0.0769, percent: 7.69, reason: null },
  bseShortName: null,
  industry: null,
  taxTreatment: 'NOT_KNOWN',
  sharesListed: 'NOT_KNOWN',
};

const DETAIL: BondDetailView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  volumePeriod: '1M',
  bond: BOND,
  lastTradeAgeDays: 1,
  priceStale: false,
  thinlyTraded: false,
  outstandingFaceValue: { value: 1000, basis: 'ORIGINAL_FACE_VALUE', changedOn: null },
  issueDate: '2019-06-10',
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
  securityCover: { value: { value: 125.5, unit: 'PERCENT' }, basis: 'principal and interest' },
  collateralAssets: [
    { assetType: 'Receivables', description: 'Book debts', remarks: 'First charge' },
    { assetType: null, description: null, remarks: null },
  ],
  trading: {
    issuerBondCount: 3,
    periods: [
      { period: '1W', bond: 0, issuer: 12 },
      { period: '1M', bond: 1, issuer: 4200 },
      { period: '6M', bond: 1400, issuer: null },
    ],
  },
  cashFlows: {
    quantity: 3,
    payments: [
      {
        repair: null,
        dueDate: '2027-06-08',
        kind: 'INTEREST',
        perBond: { interest: 89.4, principal: 0, total: 89.4 },
        forQuantity: { interest: 268.2, principal: 0, total: 268.2 },
      },
      {
        repair: null,
        dueDate: '2029-06-08',
        kind: 'FULL_REDEMPTION',
        perBond: { interest: null, principal: null, total: 1089.4 },
        forQuantity: { interest: null, principal: null, total: 3268.2 },
      },
    ],
    totalPerBond: { interest: null, principal: null, total: 1178.8 },
    totalForQuantity: { interest: null, principal: null, total: 3536.4 },
    youPay: 3004.5,
    youReceive: 3536.4,
    youEarn: 531.9,
    youGetBack: { comparedWithYouPay: 'MORE', by: 531.9 },
  },
};

const ISSUER_BONDS: BondPageView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  latestTradeAgeDays: 1,
  stale: false,
  volumePeriod: '1M',
  items: [BOND, { ...BOND, isin: 'INE831R08084', couponRate: null }],
  groups: null,
  nextToken: null,
};

/** renderPage renders the page with every prop set to a loaded page, then `props` over them. */
function renderPage(props: Partial<BondPageProps> = {}) {
  const handlers = { onQuantityChange: vi.fn(), onRetry: vi.fn() };
  render(
    <BondPage
      isin="INE831R08076"
      status="loaded"
      detail={DETAIL}
      quantityText="3"
      quantityValid
      issuerBonds={ISSUER_BONDS}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

/** section returns the page section titled `name`. */
function section(name: string): HTMLElement {
  return screen.getByRole('region', { name });
}

describe('U-WEB-25: the bond page (decision 0006)', () => {
  it('U-WEB-34: shows the time left under Matures and the month’s trades in How to buy', () => {
    renderPage();
    expect(document.querySelector('.bond-key')?.textContent).toContain('2.5 yrs left');
    const trend = screen.getByRole('link', { name: 'See the trend' });
    expect(trend.getAttribute('href')).toBe('#bond-trading');
    expect(trend.parentElement?.textContent).toMatch(/bonds? traded in the month to /);
  });

  it('shows the bar with the bond name and a tab to every section', () => {
    renderPage();
    const bar = screen.getByRole('banner');
    expect(within(bar).getByRole('link', { name: '← All bonds' }).getAttribute('href')).toBe('/');
    expect(bar.textContent).toContain('ACME FINANCE');
    const links = within(screen.getByRole('navigation', { name: 'Sections' })).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      SECTIONS.map((entry) => `#${entry.id}`),
    );
    for (const entry of SECTIONS) {
      expect(document.getElementById(entry.id)).not.toBeNull();
    }
  });

  it('heads the page with the name, the identifying line and the key figures as sent', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ACME FINANCE');
    expect(document.querySelector('.bond-meta')?.textContent).toContain('INE831R08076');
    const figures = [...document.querySelectorAll('.bond-key > div')];
    expect(figures.map((cell) => cell.querySelector('dt')?.firstChild?.textContent)).toEqual([
      'YTM',
      'Rating',
      'Coupon',
      'Matures',
      'Price of one bond',
    ]);
    expect(figures[0]?.textContent).toContain('7.69%Price of 27 Nov 2026');
    expect(figures[2]?.textContent).toContain('8.94%');
    expect(figures[3]?.textContent).toContain('8 Jun 2029');
    expect(figures[4]?.textContent).toContain('₹1,001.5Face value ₹1,000');
  });

  it('keeps the chosen tab marked at the foot of the page, and else marks the last one', () => {
    renderPage();
    const tab = (name: string) =>
      within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('link', { name });
    const root = document.documentElement;
    vi.spyOn(root, 'scrollTop', 'get').mockReturnValue(500);
    vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(500);
    vi.spyOn(root, 'scrollHeight', 'get').mockReturnValue(1000);
    fireEvent.scroll(document);
    expect(tab('Other bonds').getAttribute('aria-current')).toBe('location');
    fireEvent.click(tab('Trading'));
    fireEvent.scroll(document);
    expect(tab('Trading').getAttribute('aria-current')).toBe('location');
  });

  it('marks the section under the bar and opens the accordion a tab leads to', () => {
    renderPage();
    const tab = (name: string) =>
      within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('link', { name });
    expect(tab('How to buy').getAttribute('aria-current')).toBe('location');
    const security = section('Security and collateral').querySelector('details');
    expect(security?.open).toBe(false);
    expect(section('Cash flows').querySelector('details')?.open).toBe(true);
    fireEvent.click(tab('Collateral'));
    expect(security?.open).toBe(true);
    for (const { id } of SECTIONS) {
      const top = id === 'bond-buy' || id === 'bond-cash-flows' ? 0 : 900;
      vi.spyOn(document.getElementById(id) as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        {
          top,
        } as DOMRect,
      );
    }
    fireEvent.scroll(document);
    expect(tab('Cash flows').getAttribute('aria-current')).toBe('location');
    expect(tab('How to buy').getAttribute('aria-current')).toBeNull();
  });

  it('shows the issuer, coupon, issue and maturity dates and the detail fields without a link to itself', () => {
    renderPage();
    const details = section('Bond details');
    expect(details.textContent).toContain('IssuerACME FINANCE');
    expect(details.textContent).toContain('Coupon8.94%');
    expect(details.textContent).toContain('Issue date10 Jun 2019');
    expect(details.textContent).toContain('Maturity date8 Jun 2029');
    expect(within(details).queryByText(/View full details/)).toBeNull();
  });

  it('fills the detail and How to buy lines from the details response (decision 0012)', () => {
    renderPage({
      detail: {
        ...DETAIL,
        bond: { ...BOND, matured: true, redemptionDate: '2026-10-15' },
        lastTradeAgeDays: 150,
        priceStale: true,
        thinlyTraded: true,
        outstandingFaceValue: { value: 0, basis: 'FULL_REDEMPTION', changedOn: '2026-10-15' },
      },
    });
    const card = screen.getByRole('region', { name: 'How to buy' });
    expect(
      within(card).getByText(/Its last trade was on 27 Nov 2026 \(150 days ago\)\./).tagName,
    ).toBe('STRONG');
    expect(
      within(card).getByText('This bond matured on 15 Oct 2026; it may no longer trade.'),
    ).toBeTruthy();
    expect(
      within(card).getByText(/No units traded on BSE in the 3 months up to 27 Nov 2026\./),
    ).toBeTruthy();
    const details = section('Bond details');
    expect(details.textContent).toContain(
      'Outstanding face value₹0 per bondFully redeemed: due on 15 Oct 2026',
    );
  });

  it('shows the plain price-age line and the face value as issued for a bond that trades', () => {
    renderPage();
    const card = screen.getByRole('region', { name: 'How to buy' });
    expect(within(card).getByText('Its last trade was on 27 Nov 2026 (1 day ago).').tagName).toBe(
      'P',
    );
    expect(card.querySelectorAll('.how-to-buy-note')).toHaveLength(0);
    expect(section('Bond details').textContent).toContain(
      "Outstanding face value₹1,000 per bondAs issued; NSDL's payment schedule shows no part repayment due by 28 Nov 2026",
    );
  });

  it('shows the cover with its basis and each collateral asset as recorded', () => {
    renderPage();
    const security = section('Security and collateral');
    expect(security.textContent).toContain('125.5% of principal and interest');
    const items = within(security).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Receivables: Book debts (First charge)',
      'Not on record',
    ]);
  });

  it('says when no cover or collateral is on record', () => {
    renderPage({
      detail: {
        ...DETAIL,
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
        securityCover: { value: null, basis: null },
        collateralAssets: [],
      },
    });
    const security = section('Security and collateral');
    expect(security.textContent).toContain('Security coverNot on record');
    expect(security.textContent).toContain('No collateral asset on record');
    cleanup();
    renderPage({ detail: { ...DETAIL, securityCover: null } });
    expect(section('Security and collateral').textContent).toContain('Security coverNot on record');
    cleanup();
    renderPage({ detail: { ...DETAIL, securityCover: { value: null, basis: 'principal' } } });
    const noValue = section('Security and collateral').textContent;
    expect(noValue).toContain('Security coverNot on record');
    expect(noValue).not.toContain('of principal');
  });

  it('shows each period traded by the bond and by all the issuer’s bonds', () => {
    renderPage();
    const rows = within(section('Trading')).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'PeriodThis bondAll 3 of the issuer’s bonds',
      '1 week012',
      '1 month14,200',
      '6 months1,400Not on record',
    ]);
    cleanup();
    renderPage({ detail: { ...DETAIL, trading: { issuerBondCount: null, periods: [] } } });
    expect(section('Trading').textContent).toContain('All the issuer’s bonds');
  });

  it('shows the payments for the number of bonds with the totals as sent', () => {
    renderPage();
    const flows = section('Cash flows');
    expect(within(flows).getByRole('table').getAttribute('aria-busy')).toBe('false');
    expect(within(flows).getByRole('table').querySelector('caption')?.textContent).toBe(
      'Payments due after 28 Nov 2026 for 3 bonds, as scheduled with NSDL',
    );
    const rows = within(flows).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'DatePaymentInterestPrincipalTotal',
      '8 Jun 2027Interest₹268.2₹0₹268.2',
      '8 Jun 2029Final repaymentNot on recordNot on record₹3,268.2',
      'Total of these paymentsNot on recordNot on record₹3,536.4',
      'Per bondNot on recordNot on record₹1,178.8',
    ]);
  });

  it('shows the purchase rows and "In plain words" after the payments, as sent', () => {
    renderPage();
    const flows = section('Cash flows');
    const list = within(flows).getByRole('heading', { level: 3, name: 'For 3 bonds' });
    const rows = [...flows.querySelectorAll('.purchase-rows > div')].map((row) => row.textContent);
    expect(rows).toEqual(['You payabout ₹3,004.5', 'Total you receive₹3,536.4', 'You earn₹531.9']);
    expect(list.nextElementSibling?.getAttribute('aria-labelledby')).toBe(list.id);
    const words = screen.getByRole('region', { name: 'In plain words' });
    expect([...words.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Today, you pay about ₹3,004.5 for 3 bonds, at the last traded price of ₹1,001.5 on 27 Nov 2026 (1 day ago).',
      'If you hold them until 8 Jun 2029, you receive ₹3,536.4 in all from the payments on record that are still due.',
      'You get back more than you paid, by about ₹531.9.',
      'This uses the last traded price. The price you pay may differ, the seller may add interest built up since the last payment, and each payment goes to whoever holds the bond on its record date.',
    ]);
  });

  it('shows the purchase rows and "In plain words" with no payment listed, and a matured bond', () => {
    renderPage({
      detail: {
        ...DETAIL,
        bond: { ...BOND, matured: true },
        cashFlows: {
          ...DETAIL.cashFlows,
          quantity: 1,
          payments: [],
          youReceive: null,
          youEarn: null,
          youGetBack: null,
        },
      },
    });
    const flows = section('Cash flows');
    expect(within(flows).getByRole('heading', { level: 3, name: 'For 1 bond' })).toBeTruthy();
    const words = screen.getByRole('region', { name: 'In plain words' }).textContent;
    expect(words).toContain('This bond matured on 8 Jun 2029; it may no longer trade.');
    expect(words).toContain('for 1 bond,');
    expect(words).toContain('No future payment of this bond is on record');
  });

  it('sends the typed number of bonds and explains an invalid one', () => {
    const { onQuantityChange } = renderPage({ quantityText: '0', quantityValid: false });
    const box = screen.getByLabelText('Number of bonds');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(QUANTITY_HINT).id).toBe(box.getAttribute('aria-describedby'));
    expect(QUANTITY_HINT).toBe('Enter a whole number of bonds from 1 to 10,000.');
    fireEvent.change(box, { target: { value: '12' } });
    expect(onQuantityChange).toHaveBeenCalledWith('12');
  });

  it('says when no payment is on record, and one bond in the singular', () => {
    renderPage({
      status: 'loading',
      detail: { ...DETAIL, cashFlows: { ...DETAIL.cashFlows, quantity: 1, payments: [] } },
    });
    expect(section('Cash flows').textContent).toContain('No future payment on record');
    cleanup();
    renderPage({
      status: 'loading',
      detail: { ...DETAIL, cashFlows: { ...DETAIL.cashFlows, quantity: 1 } },
    });
    const table = within(section('Cash flows')).getByRole('table');
    expect(table.getAttribute('aria-busy')).toBe('true');
    expect(table.querySelector('caption')?.textContent).toContain('for 1 bond,');
  });

  it('lists the issuer’s bonds with this one marked and a link to all of them', () => {
    renderPage();
    const issuer = section('Bonds from this issuer');
    const items = within(issuer).getAllByRole('row').slice(1);
    expect(items[0]?.getAttribute('aria-current')).toBe('page');
    expect(items[0]?.textContent).toContain('INE831R08076 (this bond)');
    expect(issuer.textContent).toContain(
      'Traded across all of this issuer’s bonds in the month to',
    );
    expect(
      within(items[1] as HTMLElement)
        .getByRole('link')
        .getAttribute('href'),
    ).toBe('/?bond=INE831R08084');
    expect(items[1]?.textContent).toContain('Not on record');
    expect(
      within(issuer)
        .getByRole('link', { name: 'See all of ACME FINANCE’s bonds in the screener' })
        .getAttribute('href'),
    ).toBe('/?includeMatured=true&issuer=ACME%20FINANCE');
  });

  it('waits for the issuer’s bonds, and says when the bond has no issuer name', () => {
    renderPage({ issuerBonds: null });
    expect(section('Bonds from this issuer').textContent).toContain('Loading the issuer’s bonds…');
    cleanup();
    renderPage({ detail: { ...DETAIL, bond: { ...BOND, issuerName: null } } });
    expect(section('Bond details').textContent).toContain('IssuerNot on record');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Not on record');
    expect(section('Bonds from this issuer').textContent).toContain('No issuer name on record');
  });

  it('shows loading, not found and a failure with Try again before any answer', () => {
    renderPage({ status: 'loading', detail: null });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('INE831R08076');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Loading the bond…');
    cleanup();
    renderPage({ status: 'notFound', detail: null });
    expect(screen.getByRole('status').textContent).toBe(
      'No bond with ISIN INE831R08076 is in the screener. Back to all bonds',
    );
    cleanup();
    const { onRetry } = renderPage({ status: 'error', detail: null });
    expect(screen.getByRole('alert').textContent).toContain('The bond could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('keeps the last answer when a new number of bonds fails, with Try again', () => {
    const { onRetry } = renderPage({ status: 'error' });
    expect(screen.getByRole('alert').textContent).toContain(
      'The cash flows for this number of bonds could not be loaded.',
    );
    expect(section('Cash flows')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

/** unavailable returns DETAIL with the yield unavailable for `reason`, as the API sends it. */
function unavailable(reason: YieldReason): BondDetailView {
  const none = { value: null, percent: null, reason };
  return {
    ...DETAIL,
    yieldToMaturity: {
      ...DETAIL.yieldToMaturity,
      status: 'UNAVAILABLE',
      reason,
      settlementDate: null,
      cleanPrice: null,
      accruedInterest: null,
      dirtyPrice: null,
      vwapPrice: null,
      streetYieldCompounding: null,
      xirr: none,
      streetYield: none,
      vwapYield: none,
    },
  };
}

/** firstFigure returns the YTM key figure's cell. */
function firstFigure(): HTMLElement {
  return document.querySelector('.bond-key > div') as HTMLElement;
}

describe('U-WEB-37: the YTM key figure and the yield rows on the bond page (decision 0017)', () => {
  it('shows the YTM first, with its price date and a popover explaining it', () => {
    renderPage();
    const cell = firstFigure();
    expect(cell.querySelector('dd')?.firstChild?.textContent).toBe('7.69%');
    expect(cell.querySelector('small')?.textContent).toBe('Price of 27 Nov 2026');
    fireEvent.click(within(cell).getByRole('button', { name: 'About Yield to maturity (YTM)' }));
    const popover = screen.getByRole('dialog', { name: 'Yield to maturity (YTM)' });
    expect(popover.textContent).toContain('It is worked out as XIRR');
    expect(popover.textContent).toContain('Example: ');
  });

  it('emphasises the price’s age, from the yield, when the details say it is stale', () => {
    renderPage({
      detail: {
        ...DETAIL,
        priceStale: true,
        lastTradeAgeDays: 99,
        yieldToMaturity: { ...DETAIL.yieldToMaturity, priceAgeDays: 3 },
      },
    });
    const line = firstFigure().querySelector('small');
    expect(line?.textContent).toBe('Price of 27 Nov 2026, 3 days ago');
    expect(line?.querySelector('strong')).not.toBeNull();
  });

  it('shows the short reason and no number, with the long reason in the popover, when unavailable', () => {
    renderPage({ detail: unavailable('OUT_OF_RANGE') });
    const cell = firstFigure();
    expect(cell.querySelector('dd')?.textContent).toBe('Unusual price');
    expect(cell.textContent).not.toMatch(/[0-9]%/);
    fireEvent.click(within(cell).getByRole('button', { name: 'About Yield to maturity (YTM)' }));
    const popover = screen.getByRole('dialog', { name: 'Yield to maturity (YTM)' });
    expect(popover.textContent).toContain(
      'This price gives a yield outside the range shown, which usually means an unusual trade, so it is not shown.',
    );
    expect(popover.textContent).not.toContain('Example');
    expect(popover.getAttribute('aria-describedby')?.split(' ')).toHaveLength(1);
  });

  it('U-WEB-49: says "Too close to maturity" on the key figure, popover and details', () => {
    renderPage({ detail: unavailable('TOO_CLOSE_TO_MATURITY') });
    const cell = firstFigure();
    expect(cell.querySelector('dd')?.textContent).toBe('Too close to maturity');
    expect(cell.textContent).not.toMatch(/[0-9]%/);
    fireEvent.click(within(cell).getByRole('button', { name: 'About Yield to maturity (YTM)' }));
    const long = 'This bond matures within about 3 months of this price';
    expect(screen.getByRole('dialog', { name: 'Yield to maturity (YTM)' }).textContent).toContain(
      long,
    );
    const rows = section('Bond details').textContent;
    expect(rows).toContain('Street yieldToo close to maturity');
    expect(rows).toContain("Yield on the day's average priceToo close to maturity");
    expect(rows).toContain(long);
  });

  it('U-WEB-54: says "Not applicable" with a mark, leaving the YTM popover to the topic', () => {
    renderPage({ detail: unavailable('NO_CASH_FLOWS') });
    const cell = within(firstFigure());
    expect(firstFigure().querySelector('dd')?.textContent).toBe('Not applicable i');
    fireEvent.click(cell.getByRole('button', { name: /^Not applicable: / }));
    expect(screen.getByRole('dialog', { name: 'Not applicable' }).textContent).toContain(
      "so a yield can't be worked out.",
    );
    fireEvent.click(cell.getByRole('button', { name: 'About Yield to maturity (YTM)' }));
    expect(screen.getByRole('dialog').textContent).toContain('It is worked out as XIRR');
    expect(section('Bond details').textContent).toContain('Street yieldNot applicable');
  });

  it('adds the yield rows to Bond details, with the long reason under a missing figure', () => {
    renderPage();
    const text = section('Bond details').textContent;
    expect(text).toContain('Street yield (yearly compounding)7.51%');
    expect(text).toContain("Yield on the day's average price7.62%");
    expect(text).toContain('Settlement date30 Nov 2026');
    expect(text).toContain('Accrued interest₹12.5');
    expect(text).toContain('Price with accrued interest₹1,012.5');
    cleanup();
    renderPage({ detail: unavailable('MISSING_FUTURE_AMOUNTS') });
    const rows = section('Bond details').textContent;
    expect(rows).toContain('Street yieldNot yet published');
    expect(rows).toContain('Settlement dateNot yet published');
    expect(rows).toContain('Not yet published by NSDL: some future payment amounts are missing');
    expect(rows).not.toMatch(/Accrued interest₹/);
  });
});

// U-WEB-42 (decision 0018): the option flags under the YTM, the bond name under the heading and the
// data fields in Bond details, in place of the "Not on record" placeholders.
describe('BondPage data fields', () => {
  const option = {
    firstDate: '2027-02-15',
    firstDatePassed: false,
    dates: '15-02-2027',
    deadline: null,
    notice: null,
    priceBasis: null,
  };

  /** renderDetail renders the loaded page of `detail`. */
  function renderDetail(detail: BondDetailView) {
    return render(
      <BondPage
        isin={BOND.isin}
        status="loaded"
        detail={detail}
        quantityText="1"
        quantityValid
        onQuantityChange={vi.fn()}
        onRetry={vi.fn()}
        issuerBonds={null}
      />,
    );
  }

  it('shows the flags under the YTM after its price line, call first', () => {
    const { container } = renderDetail({
      ...DETAIL,
      names: { bondName: 'ACME SR I', bseShortName: 'ACME29', formerIssuerNames: [] },
      redemption: {
        type: 'Full',
        defaulted: null,
        callOption: option,
        putOption: { ...option, firstDatePassed: true },
      },
    });
    expect(container.querySelector('.bond-key dd')?.textContent).toBe(
      '7.69%Price of 27 Nov 2026Callable on 15 Feb 2027First put date 15 Feb 2027 has passed',
    );
    expect(container.querySelector('.bond-name')?.textContent).toBe('ACME SR I');
    const details = container.querySelector('#bond-details')?.textContent;
    expect(details).toContain('BSE short nameACME29');
    expect(details).toContain('Call optionCallable on 15 Feb 2027Dates: 15-02-2027');
    expect(details).not.toContain('NSE symbol');
    expect(details).not.toContain('BSE security name');
  });

  it('shows no flag, option row or name line for nulls', () => {
    const { container } = renderDetail(DETAIL);
    expect(container.querySelector('.key-figure-flag')).toBeNull();
    expect(container.querySelector('.bond-name')).toBeNull();
    expect(container.querySelector('#bond-details')?.textContent).not.toContain('Call option');
  });
});

describe('U-WEB-53 the bond page with a repaired or mismatched schedule (decision 0021)', () => {
  const repaired: BondDetailView = {
    ...DETAIL,
    bond: {
      ...BOND,
      scheduleNote: { status: 'REPAIRED', title: 'Schedule repaired', text: 'Why.' },
    },
    cashFlows: {
      ...DETAIL.cashFlows,
      payments: DETAIL.cashFlows.payments.map((payment, index) => ({
        ...payment,
        repair:
          index === 0
            ? { type: 'ADDED', publishedInterest: null, text: 'Added why.' }
            : { type: 'CORRECTED', publishedInterest: 80, text: 'Corrected why.' },
      })),
    },
  };

  it('marks the note under the YTM and in Cash flows, and labels each repaired row', () => {
    renderPage({ detail: repaired });

    expect(screen.getAllByRole('button', { name: /^Schedule repaired: ACME/ })).toHaveLength(2);
    expect(firstFigure().textContent).toContain('Schedule repaired');
    const flows = section('Cash flows');
    expect(flows.textContent).toContain('as scheduled with NSDL, with the repairs marked');
    expect(flows.textContent).toContain('NSDL lists ₹80 per bond');
    expect(flows.textContent).toContain('₹3,536.4');
    fireEvent.click(screen.getByRole('button', { name: 'Added payment of 8 Jun 2027: why' }));
    expect(screen.getByRole('dialog', { name: 'Added' }).textContent).toContain('Added why.');
    expect(
      screen.getByRole('button', { name: 'Corrected payment of 8 Jun 2029: why' }),
    ).toBeTruthy();
  });

  it('names no repairs for a REPAIRED note without a marked row', () => {
    renderPage({ detail: { ...DETAIL, bond: repaired.bond } });
    expect(section('Cash flows').textContent).not.toContain('repairs marked');
    expect(document.body.textContent).not.toContain('including the repairs');
  });

  it('keeps the note without payments, and warns by the totals of a mismatch', () => {
    const bond = {
      ...BOND,
      scheduleNote: { status: 'MISMATCH', title: 'Differs', text: 'Why.' } as const,
    };
    renderPage({ detail: { ...DETAIL, bond, cashFlows: { ...DETAIL.cashFlows, payments: [] } } });
    expect(section('Cash flows').textContent).toContain('Differs');

    cleanup();
    renderPage({ detail: { ...DETAIL, bond } });
    const flows = section('Cash flows').textContent;
    expect(flows).toContain("as scheduled with NSDL, which does not match the bond's terms");
    expect(flows).toContain("This comes from a schedule that does not match the bond's terms.");
    expect(flows).not.toContain('repairs marked');
  });
});
