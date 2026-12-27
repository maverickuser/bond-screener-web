/// <reference types="vite/client" />
// U-WEB-32 (decision 0012, screener-derived-values requirement AC-8): fixtures whose values are
// deliberately inconsistent render exactly the values sent, so nothing is recomputed; the domain
// modules of decision 0012, and every module they import, read no clock.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { outstandingFaceValueText } from './faceValue';
import { liquidityText } from './liquidity';
import { plainWords, purchaseRows } from './plainWords';
import { priceAgeLine, staleBannerText } from './priceAge';
import type { BondDetailView, BondView, VolumesView } from './viewTypes';

afterEach(() => {
  vi.unstubAllGlobals();
});

const BOND = {
  isin: 'INE001A07AB1',
  redemptionDate: '2028-02-15',
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: 1001.5, faceValue: 1000, tradedVolume: 4 },
} as unknown as BondView;

/** INCONSISTENT is a details answer whose sums and flags do not agree with each other. */
const INCONSISTENT: BondDetailView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  volumePeriod: '1M',
  bond: BOND,
  lastTradeAgeDays: 2,
  priceStale: true,
  thinlyTraded: false,
  outstandingFaceValue: { value: 700, basis: 'ORIGINAL_FACE_VALUE', changedOn: null },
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
    payments: [],
    totalPerBond: { interest: 1, principal: 2, total: 3 },
    totalForQuantity: { interest: 11, principal: 22, total: 33 },
    // youEarn is not youReceive − youPay, and youGetBack.by is unrelated to either
    youPay: 5000,
    youReceive: 7000,
    youEarn: 123,
    youGetBack: { comparedWithYouPay: 'LESS', by: 777 },
  },
};

/** INCONSISTENT_SERIES counts more traded days than market days, and a first after the last. */
const INCONSISTENT_SERIES = {
  scope: 'BOND',
  bars: [{}],
  statistics: {
    firstTradedDay: '2026-11-20',
    lastTradedDay: '2026-11-02',
    daysTraded: 40,
    marketDays: 5,
    longestNoTradeDays: 9,
  },
} as unknown as VolumesView;

describe('U-WEB-32 inconsistent values render exactly as sent', () => {
  it('shows the purchase sums and sentences as sent, never recomputed', () => {
    expect(purchaseRows(INCONSISTENT.cashFlows, true).map((row) => row.value)).toEqual([
      'about ₹5,000.00',
      '₹7,000.00',
      '−₹777.00',
    ]);
    expect(plainWords(INCONSISTENT)).toEqual([
      'Today, you pay about ₹5,000.00 for 2 bonds, at the last traded price of ₹1,001.50 on 27 Nov 2026 (2 days ago).',
      'If you hold them until 15 Feb 2028, you receive ₹7,000.00 in all from the payments on record that are still due. Of that, ₹11.00 is interest and ₹22.00 is face value paid back.',
      'You get back less than you paid, by about ₹777.00.',
      expect.stringMatching(/^This uses the last traded price\./),
    ]);
  });

  it('follows priceStale and stale as sent, whatever the age', () => {
    expect(priceAgeLine(INCONSISTENT)?.emphasised).toBe(true);
    expect(
      staleBannerText({ latestTradeDate: '2026-10-12', latestTradeAgeDays: 30, stale: false }),
    ).toBeNull();
    expect(outstandingFaceValueText(INCONSISTENT).main).toBe('₹700 per bond');
  });

  it('shows the series statistics as sent', () => {
    expect(liquidityText(INCONSISTENT_SERIES)).toBe(
      'Since its first trade in this window on 20 Nov 2026, traded on 40 of 5 BSE market days. Longest stretch without a trade: 9 market days. Last trade: 2 Nov 2026.',
    );
  });

  it('reads no clock while filling any template', () => {
    const clock = () => {
      throw new Error('the clock was read');
    };
    vi.stubGlobal('Date', Object.assign(clock, { now: clock }));
    vi.stubGlobal('performance', { now: clock });
    expect(() => {
      purchaseRows(INCONSISTENT.cashFlows, true);
      plainWords({ ...INCONSISTENT, bond: { ...BOND, matured: true } });
      priceAgeLine(INCONSISTENT);
      liquidityText(INCONSISTENT_SERIES);
      outstandingFaceValueText(INCONSISTENT);
    }).not.toThrow();
  });
});

/** SOURCES are the domain modules' texts, by path. */
const SOURCES = import.meta.glob<string>('./*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** DERIVED are decision 0012's domain modules. */
const DERIVED = ['./plainWords.ts', './priceAge.ts', './faceValue.ts', './liquidity.ts'];

/** importsOf returns the relative modules a source imports, as './name.ts'. */
function importsOf(source: string): string[] {
  return [...source.matchAll(/from '(\.\/[A-Za-z]+)'/g)].map((match) => `${match[1] ?? ''}.ts`);
}

describe('U-WEB-32 the domain modules of decision 0012 import nothing that reads the clock', () => {
  it('names no Date, performance or Temporal in them or in any module they import', () => {
    const seen = new Set<string>();
    const queue = [...DERIVED];
    while (queue.length > 0) {
      const path = queue.shift() ?? '';
      if (seen.has(path)) {
        continue;
      }
      seen.add(path);
      const source = SOURCES[path];
      expect(source, path).toBeTypeOf('string');
      const code = (source ?? '').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
      expect(code, path).not.toMatch(/\bDate\b|\bperformance\b|\bTemporal\b/);
      queue.push(...importsOf(code));
    }
    expect([...seen].sort()).toEqual([
      './enums.ts',
      './faceValue.ts',
      './format.ts',
      './issuerNames.ts',
      './liquidity.ts',
      './plainWords.ts',
      './priceAge.ts',
      './scheduleRepair.ts',
      './viewTypes.ts',
      './volumePeriod.ts',
      './yield.ts',
    ]);
  });
});
