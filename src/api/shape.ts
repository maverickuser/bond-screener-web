// Shape checks of the response bodies (LLD 3.2): every required property of the domain view
// types is present with its JSON type, so components can render what the client returns. Enum
// members are checked as strings; W12b checks the view types against the generated types.
import type {
  BondDetailView,
  BondPageView,
  BondPositionView,
  FacetsView,
  VolumesView,
} from '../domain/viewTypes';

/** Check reports whether a parsed JSON value has a shape. */
type Check = (value: unknown) => boolean;

/** isRecord reports whether value is a JSON object (not null, not an array). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const text: Check = (value) => typeof value === 'string';
const num: Check = (value) => typeof value === 'number' && Number.isFinite(value);
const flag: Check = (value) => typeof value === 'boolean';

/** nullable accepts null or what `check` accepts. */
function nullable(check: Check): Check {
  return (value) => value === null || check(value);
}

/** listOf accepts an array whose every element `check` accepts. */
function listOf(check: Check): Check {
  return (value) => Array.isArray(value) && value.every(check);
}

/** shape accepts an object holding every field of `fields`, each accepted by its check. */
function shape(fields: Readonly<Record<string, Check>>): Check {
  return (value) =>
    isRecord(value) &&
    Object.entries(fields).every(
      ([name, check]) => Object.hasOwn(value, name) && check(value[name]),
    );
}

const percent = shape({ value: num, unit: text });
const rating = shape({
  grade: text,
  notch: nullable(text),
  text: nullable(text),
  agency: text,
  agencyName: nullable(text),
  ratingDate: nullable(text),
  outlook: nullable(text),
});
const yieldFigure = shape({ value: nullable(num), percent: nullable(num), reason: nullable(text) });
const bond = shape({
  isin: text,
  issuerName: nullable(text),
  bseScripCode: nullable(text),
  rating: nullable(rating),
  ratings: listOf(rating),
  couponRate: nullable(percent),
  incomePerLakhFaceValuePerYear: nullable(num),
  interestFrequency: text,
  structure: text,
  redemptionDate: nullable(text),
  matured: flag,
  timeToMaturity: nullable(shape({ value: num, unit: text })),
  lastTrade: shape({
    tradeDate: text,
    closePrice: nullable(num),
    faceValue: nullable(num),
    tradedVolume: nullable(num),
  }),
  tradedVolume: num,
  backing: text,
  repaymentPriority: text,
  issuerType: text,
  defaultOnRecord: flag,
  creditEnhanced: flag,
  ytm: yieldFigure,
  noYieldReason: nullable(text),
  scheduleNote: nullable(shape({ status: text, title: text, text })),
  bseShortName: nullable(text),
  industry: nullable(text),
  taxTreatment: text,
  sharesListed: text,
});
const gradeNotch = shape({ grade: text, notch: text });
const group = shape({
  groupKey: text,
  issuerName: nullable(text),
  bondCount: num,
  bestRating: nullable(gradeNotch),
  worstRating: nullable(gradeNotch),
  couponRange: nullable(shape({ min: percent, max: percent })),
  maturityRange: nullable(shape({ earliest: text, latest: text })),
  tradedVolume: num,
  issuerType: text,
  defaultOnRecordCount: num,
  bond: nullable(bond),
});
const bondPage = shape({
  latestTradeDate: nullable(text),
  asOfDate: text,
  latestTradeAgeDays: nullable(num),
  stale: nullable(flag),
  volumePeriod: text,
  items: listOf(bond),
  groups: nullable(listOf(group)),
  nextToken: nullable(text),
});

const counts = listOf(shape({ value: text, count: num }));
const facets = shape({
  latestTradeDate: nullable(text),
  asOfDate: text,
  latestTradeAgeDays: nullable(num),
  stale: nullable(flag),
  totals: shape({ matching: num, ratedAOrBetter: num, issuers: num }),
  groups: shape({
    ratingGrade: counts,
    ratingAgency: counts,
    issuerType: counts,
    security: counts,
    seniority: counts,
    interestFrequency: counts,
    structure: counts,
    taxTreatment: counts,
    sharesListed: counts,
  }),
  issuers: listOf(shape({ name: text, count: num })),
  industries: listOf(shape({ name: text, count: num })),
  industryNotKnownCount: num,
  couponHistogram: shape({
    bins: listOf(shape({ from: num, to: nullable(num), count: num })),
    unknownCount: num,
  }),
  maturityHistogram: shape({
    bins: listOf(shape({ fromMonths: num, toMonths: nullable(num), count: num })),
    unknownCount: num,
    maturedCount: num,
  }),
  priceHistogram: shape({
    bins: listOf(shape({ from: num, to: nullable(num), count: num })),
    unknownCount: num,
  }),
  creditEnhancedCount: num,
});

const amounts = shape({ interest: nullable(num), principal: nullable(num), total: nullable(num) });
const optionTerms = shape({
  firstDate: nullable(text),
  firstDatePassed: nullable(flag),
  dates: nullable(text),
  deadline: nullable(text),
  notice: nullable(text),
  priceBasis: nullable(text),
});
const guarantor = shape({
  kind: text,
  name: nullable(text),
  nature: nullable(text),
  percent: nullable(num),
  details: nullable(text),
});
const bondDetail = shape({
  latestTradeDate: nullable(text),
  asOfDate: text,
  volumePeriod: text,
  bond,
  lastTradeAgeDays: nullable(num),
  priceStale: nullable(flag),
  thinlyTraded: flag,
  outstandingFaceValue: nullable(shape({ value: num, basis: text, changedOn: nullable(text) })),
  issueDate: nullable(text),
  yieldToMaturity: shape({
    status: text,
    reason: nullable(text),
    priceDate: nullable(text),
    priceAgeDays: nullable(num),
    settlementDate: nullable(text),
    cleanPrice: nullable(num),
    accruedInterest: nullable(num),
    dirtyPrice: nullable(num),
    vwapPrice: nullable(num),
    streetYieldCompounding: nullable(text),
    priceBasis: nullable(text),
    priceBasisSource: nullable(text),
    xirr: yieldFigure,
    streetYield: yieldFigure,
    vwapYield: yieldFigure,
    calculationVersion: nullable(num),
    computedAt: nullable(text),
  }),
  names: shape({
    bondName: nullable(text),
    bseShortName: nullable(text),
    formerIssuerNames: listOf(text),
  }),
  issuer: shape({
    cin: nullable(text),
    sharesListed: text,
    nature: nullable(text),
    industry: shape({
      macro: nullable(text),
      sector: nullable(text),
      industry: nullable(text),
      basicIndustry: nullable(text),
    }),
  }),
  issue: shape({
    mode: nullable(text),
    scheduledOpeningDate: nullable(text),
    scheduledClosingDate: nullable(text),
    actualClosingDate: nullable(text),
  }),
  tax: shape({ taxFree: nullable(flag), incomeTaxSection: nullable(text) }),
  guarantee: shape({ status: nullable(text), guarantors: listOf(guarantor) }),
  redemption: shape({
    type: nullable(text),
    defaulted: nullable(text),
    callOption: nullable(optionTerms),
    putOption: nullable(optionTerms),
  }),
  securityCover: nullable(shape({ value: nullable(percent), basis: nullable(text) })),
  collateralAssets: listOf(
    shape({ assetType: nullable(text), description: nullable(text), remarks: nullable(text) }),
  ),
  trading: shape({
    issuerBondCount: nullable(num),
    periods: listOf(shape({ period: text, bond: num, issuer: nullable(num) })),
  }),
  cashFlows: shape({
    quantity: num,
    payments: listOf(
      shape({
        dueDate: text,
        kind: text,
        perBond: amounts,
        forQuantity: amounts,
        repair: nullable(shape({ type: text, publishedInterest: nullable(num), text })),
      }),
    ),
    totalPerBond: amounts,
    totalForQuantity: amounts,
    youPay: nullable(num),
    youReceive: nullable(num),
    youEarn: nullable(num),
    youGetBack: nullable(shape({ comparedWithYouPay: text, by: num })),
  }),
});

const chartDay = shape({
  date: text,
  xPercent: num,
  tooltipAlign: text,
  labelRow: nullable(text),
  phoneLabel: flag,
  monthLabel: nullable(text),
  phoneMonthLabel: nullable(text),
  traded: flag,
  units: num,
  barHeightPercent: num,
  aboveCap: flag,
  topRank: nullable(num),
  outsideRange: nullable(flag),
  closePrice: nullable(num),
  ytm: nullable(shape({ percent: nullable(num), reason: nullable(text) })),
  numberOfTrades: nullable(num),
  turnover: nullable(num),
});
const chartPoint = shape({ xPercent: num, yPercent: num });
const chartPane = shape({
  ticks: listOf(shape({ value: num, yPercent: num })),
  segments: listOf(shape({ dot: flag, points: listOf(chartPoint) })),
  end: chartPoint,
});
const tradingChart = shape({
  hasTrade: flag,
  slotPercent: num,
  days: listOf(chartDay),
  tiles: shape({
    bondsTraded: shape({ total: num, typical: nullable(num) }),
    daysTraded: shape({ traded: num, marketDays: num, lastTradedDay: nullable(text) }),
    lastPrice: nullable(
      shape({ value: num, date: text, changePercent: nullable(num), since: nullable(text) }),
    ),
    ytm: nullable(
      shape({
        percent: nullable(num),
        reason: nullable(text),
        date: text,
        changeBps: nullable(num),
        since: nullable(text),
      }),
    ),
  }),
  volume: shape({
    cap: nullable(num),
    typical: nullable(shape({ units: num, heightPercent: num })),
  }),
  price: nullable(chartPane),
  yield: nullable(chartPane),
  priceBasis: nullable(text),
  priceBasisSource: nullable(text),
  sizeFilter: nullable(shape({ inRange: num, tradedDays: num })),
});

const volumes = shape({
  latestTradeDate: text,
  asOfDate: text,
  scope: text,
  period: nullable(text),
  bucket: text,
  firstDay: text,
  lastDay: text,
  bondCount: num,
  totalUnits: num,
  bars: listOf(
    shape({
      firstDay: text,
      lastDay: text,
      units: num,
      heightPercent: num,
      inRange: nullable(flag),
    }),
  ),
  range: nullable(
    shape({ min: nullable(num), max: nullable(num), barsInRange: num, barCount: num }),
  ),
  band: nullable(shape({ low: num, high: num, lowPercent: num, highPercent: num })),
  statistics: shape({
    firstTradedDay: nullable(text),
    marketDays: num,
    daysTraded: num,
    longestNoTradeDays: num,
    lastTradedDay: nullable(text),
  }),
  // Required since decision 0045; null unless the bars are daily
  chart: nullable(tradingChart),
});

const neighbour = shape({ isin: text, issuerName: nullable(text) });
const bondPosition = shape({
  latestTradeDate: nullable(text),
  asOfDate: text,
  isin: text,
  position: nullable(num),
  total: num,
  previous: nullable(neighbour),
  next: nullable(neighbour),
});

/** isBondPage reports whether a parsed body has the shape of a bonds page. */
export function isBondPage(value: unknown): value is BondPageView {
  return bondPage(value);
}

/** isFacets reports whether a parsed body has the shape of a facets response. */
export function isFacets(value: unknown): value is FacetsView {
  return facets(value);
}

/** isBondDetail reports whether a parsed body has the shape of one bond's details. */
export function isBondDetail(value: unknown): value is BondDetailView {
  return bondDetail(value);
}

/** isVolumes reports whether a parsed body has the shape of a volume series. */
export function isVolumes(value: unknown): value is VolumesView {
  return volumes(value);
}

/** isBondPosition reports whether a parsed body has the shape of a bond's place in the list. */
export function isBondPosition(value: unknown): value is BondPositionView {
  return bondPosition(value);
}
