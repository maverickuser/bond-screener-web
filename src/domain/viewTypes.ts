// Structural view types of the screener response bodies (data-processing-service LLD 20.7 to
// 20.13, read OpenAPI 1.9.0 schemas named in each comment). The API client returns them and components
// render them, so components never import api. W12b checks them against the generated types.
import type {
  Backing,
  InterestFrequency,
  IssuerType,
  Notch,
  PriceBasis,
  PriceBasisSource,
  RatingAgency,
  RatingGrade,
  RepaymentPriority,
  SharesListed,
  Structure,
  TaxTreatment,
  YieldCompounding,
  YieldReason,
} from './enums';
import type { VolumePeriod } from './volumePeriod';

/** IsoDate is a calendar date as the API sends it, YYYY-MM-DD. */
export type IsoDate = string;

/** Percent is a rate as sent (Percent). */
export interface Percent {
  readonly value: number;
  readonly unit: 'PERCENT';
}

/** RatingView is one agency's current rating (ScreenerRating). */
export interface RatingView {
  readonly grade: RatingGrade;
  readonly notch: Notch | null;
  readonly text: string | null;
  readonly agency: RatingAgency;
  readonly agencyName: string | null;
  readonly ratingDate: IsoDate | null;
  readonly outlook: string | null;
}

/** LastTradeView is the latest BSE daily summary, values as stored (ScreenerLastTrade). */
export interface LastTradeView {
  readonly tradeDate: IsoDate;
  readonly closePrice: number | null;
  readonly faceValue: number | null;
  readonly tradedVolume: number | null;
}

/** TimeToMaturityView is a bond's time left in the unit the API chose (ScreenerTimeToMaturity). */
export interface TimeToMaturityView {
  readonly value: number;
  readonly unit: 'DAYS' | 'MONTHS' | 'YEARS';
}

/**
 * YieldFigureView is one yield figure (ScreenerYieldFigure, decision 0017): `value` and `percent`
 * are both null exactly when `reason` is set. `percent` is the API's display value, two decimals.
 */
export interface YieldFigureView {
  readonly value: number | null;
  readonly percent: number | null;
  readonly reason: YieldReason | null;
}

/** ScheduleNoteView is the service's wording for a repaired or mismatched payment schedule. */
export interface ScheduleNoteView {
  readonly status: 'REPAIRED' | 'MISMATCH';
  readonly title: string;
  readonly text: string;
}

/**
 * PaymentRepairView marks a payment the service added or corrected: a repaired coupon, a repayment
 * worked out from the interest (since 1.15.0) or an amount shown for one bond (since 1.16.0).
 * `publishedInterest` is NSDL's interest on one bond, whatever the quantity asked; null for `ADDED`
 * and where a correction left the interest as it was.
 */
export interface PaymentRepairView {
  readonly type: 'ADDED' | 'CORRECTED';
  readonly publishedInterest: number | null;
  readonly text: string;
}

/** BondView is one bond row (ScreenerBond). */
export interface BondView {
  readonly isin: string;
  readonly issuerName: string | null;
  readonly bseScripCode: string | null;
  readonly rating: RatingView | null;
  readonly ratings: readonly RatingView[];
  readonly couponRate: Percent | null;
  readonly incomePerLakhFaceValuePerYear: number | null;
  readonly interestFrequency: InterestFrequency;
  readonly structure: Structure;
  readonly redemptionDate: IsoDate | null;
  readonly matured: boolean;
  /** timeToMaturity is the API's time left (DPS decision 0017); null once matured or without a date. */
  readonly timeToMaturity: TimeToMaturityView | null;
  readonly lastTrade: LastTradeView;
  readonly tradedVolume: number;
  readonly backing: Backing;
  readonly repaymentPriority: RepaymentPriority;
  readonly issuerType: IssuerType;
  readonly defaultOnRecord: boolean;
  /** creditEnhanced is true when any current rating is marked (CE) or (SO) (DPS decision 0013). */
  readonly creditEnhanced: boolean;
  /** ytm is the stored XIRR of the latest summary, never null as a whole (since 1.8.0). */
  readonly ytm: YieldFigureView;
  /** noYieldReason is the service's sentence for why there is no yield; null with one (1.14.0). */
  readonly noYieldReason: string | null;
  /** scheduleNote says what the schedule check did to the payments; null when nothing (1.13.0). */
  readonly scheduleNote: ScheduleNoteView | null;
  /** bseShortName to sharesListed are the row's bond-page data (decision 0018, since 1.9.0). */
  readonly bseShortName: string | null;
  readonly industry: string | null;
  readonly taxTreatment: TaxTreatment;
  readonly sharesListed: SharesListed;
}

/** GradeNotch is a lead rating's grade and notch (ScreenerGradeNotch). */
export interface GradeNotch {
  readonly grade: RatingGrade;
  readonly notch: Notch;
}

/** IssuerGroupView is one issuer group row (ScreenerIssuerGroup). */
export interface IssuerGroupView {
  readonly groupKey: string;
  readonly issuerName: string | null;
  readonly bondCount: number;
  readonly bestRating: GradeNotch | null;
  readonly worstRating: GradeNotch | null;
  readonly couponRange: { readonly min: Percent; readonly max: Percent } | null;
  readonly maturityRange: { readonly earliest: IsoDate; readonly latest: IsoDate } | null;
  readonly tradedVolume: number;
  readonly issuerType: IssuerType;
  readonly defaultOnRecordCount: number;
  readonly bond: BondView | null;
}

/**
 * DataAgeView is how old a response's latest trade is, as the API counts it (decision 0012): whole
 * days to `asOfDate` and whether that is more than 7; both null without `latestTradeDate`.
 */
export interface DataAgeView {
  readonly latestTradeAgeDays: number | null;
  readonly stale: boolean | null;
}

/** BondPageView is one page of bond rows, or of issuer groups (ScreenerBondPage). */
export interface BondPageView extends DataAgeView {
  readonly latestTradeDate: IsoDate | null;
  readonly asOfDate: IsoDate;
  readonly volumePeriod: VolumePeriod;
  readonly items: readonly BondView[];
  readonly groups: readonly IssuerGroupView[] | null;
  readonly nextToken: string | null;
}

/** FacetCount is one chip's count (ScreenerCount). */
export interface FacetCount {
  readonly value: string;
  readonly count: number;
}

/** CouponBin is one coupon histogram bin; `to` is exclusive and null for the open last bin. */
export interface CouponBin {
  readonly from: number;
  readonly to: number | null;
  readonly count: number;
}

/** MaturityBin is one maturity histogram bin in whole months; `toMonths` is null for the last bin. */
export interface MaturityBin {
  readonly fromMonths: number;
  readonly toMonths: number | null;
  readonly count: number;
}

/** PriceBin is one price histogram bin in rupees; `to` is exclusive and null for the open last bin. */
export interface PriceBin {
  readonly from: number;
  readonly to: number | null;
  readonly count: number;
}

/** FacetsView is the facets response (ScreenerFacets). */
export interface FacetsView extends DataAgeView {
  readonly latestTradeDate: IsoDate | null;
  readonly asOfDate: IsoDate;
  readonly totals: {
    readonly matching: number;
    readonly ratedAOrBetter: number;
    readonly issuers: number;
  };
  readonly groups: {
    readonly ratingGrade: readonly FacetCount[];
    readonly ratingAgency: readonly FacetCount[];
    readonly issuerType: readonly FacetCount[];
    readonly security: readonly FacetCount[];
    readonly seniority: readonly FacetCount[];
    readonly interestFrequency: readonly FacetCount[];
    readonly structure: readonly FacetCount[];
    readonly taxTreatment: readonly FacetCount[];
    readonly sharesListed: readonly FacetCount[];
  };
  readonly issuers: readonly { readonly name: string; readonly count: number }[];
  /** industries are the finest industry levels with their counts (decision 0018). */
  readonly industries: readonly { readonly name: string; readonly count: number }[];
  readonly industryNotKnownCount: number;
  readonly couponHistogram: { readonly bins: readonly CouponBin[]; readonly unknownCount: number };
  readonly maturityHistogram: {
    readonly bins: readonly MaturityBin[];
    readonly unknownCount: number;
    readonly maturedCount: number;
  };
  /** priceHistogram's bin edges are the price slider's stops (DPS decision 0013). */
  readonly priceHistogram: { readonly bins: readonly PriceBin[]; readonly unknownCount: number };
  readonly creditEnhancedCount: number;
}

/**
 * AmountsView is one payment or total in rupees, as the API works it out (decision 0006): the
 * stored total and, where they can be told apart, its principal and interest; null when unknown.
 */
export interface AmountsView {
  readonly interest: number | null;
  readonly principal: number | null;
  readonly total: number | null;
}

/** PaymentKind is what a scheduled payment pays. */
export type PaymentKind = 'INTEREST' | 'PARTIAL_REDEMPTION' | 'FULL_REDEMPTION' | 'OTHER';

/** PaymentView is one future scheduled payment, on one bond and on the chosen quantity. */
export interface PaymentView {
  readonly dueDate: IsoDate;
  readonly kind: PaymentKind;
  readonly perBond: AmountsView;
  readonly forQuantity: AmountsView;
  /** repair is set on a repaired coupon; the amounts already use it (since 1.13.0). */
  readonly repair: PaymentRepairView | null;
}

/** FaceValueBasis is the rule that gave a bond's outstanding face value (DPS decision 0016). */
export type FaceValueBasis =
  'PARTIAL_REDEMPTION' | 'FULL_REDEMPTION' | 'ORIGINAL_FACE_VALUE' | 'LAST_TRADE';

/** OutstandingFaceValueView is one bond's face value on `asOfDate`; `changedOn` is a redemption's date. */
export interface OutstandingFaceValueView {
  readonly value: number;
  readonly basis: FaceValueBasis;
  readonly changedOn: IsoDate | null;
}

/** YouGetBackView is how what you receive compares with what you pay, and by how much (never negative). */
export interface YouGetBackView {
  readonly comparedWithYouPay: 'MORE' | 'LESS' | 'SAME';
  readonly by: number;
}

/** BondYieldView is a bond's yield record for its last trade date (ScreenerBondYield, since 1.8.0). */
export interface BondYieldView {
  readonly status: 'AVAILABLE' | 'UNAVAILABLE';
  readonly reason: YieldReason | null;
  readonly priceDate: IsoDate | null;
  readonly priceAgeDays: number | null;
  readonly settlementDate: IsoDate | null;
  readonly cleanPrice: number | null;
  readonly accruedInterest: number | null;
  readonly dirtyPrice: number | null;
  readonly vwapPrice: number | null;
  readonly streetYieldCompounding: YieldCompounding | null;
  /** priceBasis and priceBasisSource are both null without a basis (decision 0019, since 1.10.0). */
  readonly priceBasis: PriceBasis | null;
  readonly priceBasisSource: PriceBasisSource | null;
  readonly xirr: YieldFigureView;
  readonly streetYield: YieldFigureView;
  readonly vwapYield: YieldFigureView;
  readonly calculationVersion: number | null;
  readonly computedAt: string | null;
}

/** TradingPeriod is a period of the bond details' trading table. */
export type TradingPeriod = '1W' | '1M' | '3M' | '6M';

/** OptionTermsView is a call or put option on record (ScreenerOptionTerms, decision 0018). */
export interface OptionTermsView {
  /** firstDate is the one date the deadline states; firstDatePassed is null without it. */
  readonly firstDate: IsoDate | null;
  readonly firstDatePassed: boolean | null;
  readonly dates: string | null;
  readonly deadline: string | null;
  readonly notice: string | null;
  readonly priceBasis: string | null;
}

/** GuarantorView is one guarantee; the API sends no name for PERSONAL or OTHER (ScreenerGuarantor). */
export interface GuarantorView {
  readonly kind: 'CORPORATE' | 'GOVERNMENT' | 'PERSONAL' | 'OTHER';
  readonly name: string | null;
  readonly nature: string | null;
  readonly percent: number | null;
  readonly details: string | null;
}

/** BondDetailView is the body of GET /v1/screener/bonds/{isin} (DPS decision 0014). */
export interface BondDetailView {
  readonly latestTradeDate: IsoDate | null;
  readonly asOfDate: IsoDate;
  readonly volumePeriod: '1M';
  readonly bond: BondView;
  readonly lastTradeAgeDays: number | null;
  readonly priceStale: boolean | null;
  readonly thinlyTraded: boolean;
  readonly outstandingFaceValue: OutstandingFaceValueView | null;
  readonly issueDate: IsoDate | null;
  /** yieldToMaturity is the yield record of the last trade date, never null (since 1.8.0). */
  readonly yieldToMaturity: BondYieldView;
  /** names to redemption are the bond-page data (decision 0018, since 1.9.0). */
  readonly names: {
    readonly bondName: string | null;
    readonly bseShortName: string | null;
    readonly formerIssuerNames: readonly string[];
  };
  readonly issuer: {
    readonly cin: string | null;
    readonly sharesListed: SharesListed;
    readonly nature: string | null;
    readonly industry: {
      readonly macro: string | null;
      readonly sector: string | null;
      readonly industry: string | null;
      readonly basicIndustry: string | null;
    };
  };
  readonly issue: {
    readonly mode: string | null;
    readonly scheduledOpeningDate: IsoDate | null;
    readonly scheduledClosingDate: IsoDate | null;
    readonly actualClosingDate: IsoDate | null;
  };
  readonly tax: { readonly taxFree: boolean | null; readonly incomeTaxSection: string | null };
  readonly guarantee: {
    readonly status: string | null;
    readonly guarantors: readonly GuarantorView[];
  };
  readonly redemption: {
    readonly type: string | null;
    readonly defaulted: string | null;
    readonly callOption: OptionTermsView | null;
    readonly putOption: OptionTermsView | null;
  };
  readonly securityCover: { readonly value: Percent | null; readonly basis: string | null } | null;
  readonly collateralAssets: readonly {
    readonly assetType: string | null;
    readonly description: string | null;
    readonly remarks: string | null;
  }[];
  readonly trading: {
    readonly issuerBondCount: number | null;
    readonly periods: readonly {
      readonly period: TradingPeriod;
      readonly bond: number;
      readonly issuer: number | null;
    }[];
  };
  readonly cashFlows: {
    readonly quantity: number;
    readonly payments: readonly PaymentView[];
    readonly totalPerBond: AmountsView;
    readonly totalForQuantity: AmountsView;
    /** youPay to youGetBack are the purchase sums as the API works them out (decision 0012). */
    readonly youPay: number | null;
    readonly youReceive: number | null;
    readonly youEarn: number | null;
    readonly youGetBack: YouGetBackView | null;
  };
}

/** SeriesPeriod is a volume series' window: a volume period of at least a week (DPS decision 0015). */
export type SeriesPeriod = Exclude<VolumePeriod, '1D'>;

/** VolumeScope is whose trading a volume series sums: the bond alone or all its issuer's bonds. */
export type VolumeScope = 'BOND' | 'ISSUER';

/** VolumeBucket is the length of one bar of a volume series. */
export type VolumeBucket = 'DAY' | 'WEEK' | 'MONTH';

/** VolumeBarView is one bar: its first and last market day, units, and height as the API drew it. */
export interface VolumeBarView {
  readonly firstDay: IsoDate;
  readonly lastDay: IsoDate;
  readonly units: number;
  readonly heightPercent: number;
  /** inRange says whether the bar is within the reader's range; null without one. */
  readonly inRange: boolean | null;
}

/** LiquidityStatisticsView is a volume series' trading days, counted from its first traded day. */
export interface LiquidityStatisticsView {
  readonly firstTradedDay: IsoDate | null;
  readonly marketDays: number;
  readonly daysTraded: number;
  readonly longestNoTradeDays: number;
  readonly lastTradedDay: IsoDate | null;
}

/** ChartYieldView is a day's yield to maturity; percent is null exactly when a reason hides it. */
export interface ChartYieldView {
  readonly percent: number | null;
  readonly reason: YieldReason | null;
}

/**
 * ChartDayView is one BSE market day of the trading chart (ScreenerChartDay, decision 0045). Its
 * positions are percentages of the plot, used as sent. closePrice, ytm, numberOfTrades and turnover
 * are null on a day without a trade and on every day of the ISSUER scope.
 */
export interface ChartDayView {
  readonly date: IsoDate;
  readonly xPercent: number;
  readonly tooltipAlign: 'START' | 'MIDDLE' | 'END';
  /** labelRow is the row of the day's date label; null without one. */
  readonly labelRow: 'TOP' | 'BOTTOM' | null;
  readonly phoneLabel: boolean;
  /** monthLabel starts at the day (START) or ends at the plot's right edge (END); null without one. */
  readonly monthLabel: 'START' | 'END' | null;
  readonly phoneMonthLabel: 'START' | 'END' | null;
  readonly traded: boolean;
  readonly units: number;
  readonly barHeightPercent: number;
  readonly aboveCap: boolean;
  /** topRank is set on the three above-cap days with the most units, 1 the largest. */
  readonly topRank: 1 | 2 | 3 | null;
  /** outsideRange is null without a size filter and on a day without a trade. */
  readonly outsideRange: boolean | null;
  readonly closePrice: number | null;
  readonly ytm: ChartYieldView | null;
  readonly numberOfTrades: number | null;
  /** turnover is in rupees; null when not recorded, never 0 for missing. */
  readonly turnover: number | null;
}

/** ChartPointView is a point of a line pane, in percent from its left and top edges. */
export interface ChartPointView {
  readonly xPercent: number;
  readonly yPercent: number;
}

/** ChartTickView is one labelled value of a line pane's scale. */
export interface ChartTickView {
  readonly value: number;
  readonly yPercent: number;
}

/** ChartSegmentView is a run of consecutive days with a value; dot says the run has one point. */
export interface ChartSegmentView {
  readonly dot: boolean;
  readonly points: readonly ChartPointView[];
}

/** ChartPaneView is the price or yield line (ScreenerChartPane); end is the last point drawn. */
export interface ChartPaneView {
  readonly ticks: readonly ChartTickView[];
  readonly segments: readonly ChartSegmentView[];
  readonly end: ChartPointView;
}

/** ChartLastPriceView is the last close in the window and its change from the first, since `since`. */
export interface ChartLastPriceView {
  readonly value: number;
  readonly date: IsoDate;
  readonly changePercent: number | null;
  readonly since: IsoDate | null;
}

/** ChartYtmTileView is the latest traded day's yield and its change in basis points since `since`. */
export interface ChartYtmTileView extends ChartYieldView {
  readonly date: IsoDate;
  readonly changeBps: number | null;
  readonly since: IsoDate | null;
}

/** ChartTilesView are the figures above the trading chart. */
export interface ChartTilesView {
  readonly bondsTraded: { readonly total: number; readonly typical: number | null };
  readonly daysTraded: {
    readonly traded: number;
    readonly marketDays: number;
    readonly lastTradedDay: IsoDate | null;
  };
  /** lastPrice is null when no traded day has a close, and for the ISSUER scope. */
  readonly lastPrice: ChartLastPriceView | null;
  /** ytm is null in a window without a trade, and for the ISSUER scope. */
  readonly ytm: ChartYtmTileView | null;
}

/**
 * TradingChartView is the price, yield and trading chart of a daily volume series
 * (ScreenerTradingChart, decision 0045, since read OpenAPI 1.18.0). The API works out every value,
 * position and flag; the site draws them as sent.
 */
export interface TradingChartView {
  readonly hasTrade: boolean;
  /** slotPercent is the width of one day's column; 0 without a market day. */
  readonly slotPercent: number;
  /** days are the window's market days, oldest first. */
  readonly days: readonly ChartDayView[];
  readonly tiles: ChartTilesView;
  /** volume.cap is the units at the top of the scale; null, like typical, without a traded day. */
  readonly volume: {
    readonly cap: number | null;
    readonly typical: { readonly units: number; readonly heightPercent: number } | null;
  };
  /** price and yield are null when no day has a value. */
  readonly price: ChartPaneView | null;
  readonly yield: ChartPaneView | null;
  readonly priceBasis: PriceBasis | null;
  readonly priceBasisSource: PriceBasisSource | null;
  /** sizeFilter counts the traded days inside the reader's size range; null without one. */
  readonly sizeFilter: { readonly inRange: number; readonly tradedDays: number } | null;
}

/** VolumesView is the body of GET /v1/screener/bonds/{isin}/volumes (DPS decision 0015). */
export interface VolumesView {
  readonly latestTradeDate: IsoDate;
  readonly asOfDate: IsoDate;
  readonly scope: VolumeScope;
  /** period is null when the reader chose the days. */
  readonly period: SeriesPeriod | null;
  readonly bucket: VolumeBucket;
  readonly firstDay: IsoDate;
  readonly lastDay: IsoDate;
  readonly bondCount: number;
  readonly totalUnits: number;
  readonly bars: readonly VolumeBarView[];
  readonly band: {
    readonly low: number;
    readonly high: number;
    readonly lowPercent: number;
    readonly highPercent: number;
  } | null;
  readonly range: {
    readonly min: number | null;
    readonly max: number | null;
    readonly barsInRange: number;
    readonly barCount: number;
  } | null;
  readonly statistics: LiquidityStatisticsView;
  /** chart is null unless the bars are daily (decision 0045, since 1.18.0). */
  readonly chart: TradingChartView | null;
}

/** NeighbourView is the bond before or after a bond in the list (decision 0018). */
export interface NeighbourView {
  readonly isin: string;
  readonly issuerName: string | null;
}

/** BondPositionView is a bond's place in the list for given filters and sort, as the API sent it. */
export interface BondPositionView {
  readonly latestTradeDate: string | null;
  readonly asOfDate: string;
  readonly isin: string;
  /** position is 1-based, or null when the bond does not match the filters. */
  readonly position: number | null;
  readonly total: number;
  readonly previous: NeighbourView | null;
  readonly next: NeighbourView | null;
}
