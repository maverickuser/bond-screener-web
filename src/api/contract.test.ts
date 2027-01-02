// C-WEB-01, type half (LLD 5, read OpenAPI 1.18.0 since decision 0045): the W4 view types and the
// W12a client's return types equal the types generated from the OpenAPI copy. The checks are types, so `make lint` (tsc --noEmit) fails on any
// drift; the test only keeps Vitest from reporting an empty file.
import { describe, expectTypeOf, it } from 'vitest';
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
} from '../domain/enums';
import type {
  AmountsView,
  BondDetailView,
  DataAgeView,
  LiquidityStatisticsView,
  OutstandingFaceValueView,
  VolumesView,
  YouGetBackView,
  BondPageView,
  BondPositionView,
  NeighbourView,
  BondYieldView,
  YieldFigureView,
  BondView,
  ChartDayView,
  ChartPaneView,
  FacetsView,
  GradeNotch,
  GuarantorView,
  OptionTermsView,
  IssuerGroupView,
  LastTradeView,
  PaymentRepairView,
  PaymentView,
  ScheduleNoteView,
  Percent,
  RatingView,
  TradingChartView,
} from '../domain/viewTypes';
import type { VolumePeriod } from '../domain/volumePeriod';
import type { ScreenerClient } from './client';
import type { components, operations } from './generated/readApi';

/** Schemas are the generated (readonly) component schemas of the copy. */
type Schemas = components['schemas'];

/** Ok200 is the JSON body of an operation's 200 response, as the copy defines it. */
type Ok200<Operation extends keyof operations> = operations[Operation]['responses'][200] extends {
  readonly content: { readonly 'application/json': infer Body };
}
  ? Body
  : never;

describe('C-WEB-01: view types and client return types equal the generated types', () => {
  it('holds at compile time', () => {
    expectTypeOf<RatingGrade>().toEqualTypeOf<Schemas['ScreenerRatingGrade']>();
    expectTypeOf<RatingAgency>().toEqualTypeOf<Schemas['ScreenerRatingAgency']>();
    expectTypeOf<IssuerType>().toEqualTypeOf<Schemas['ScreenerIssuerType']>();
    expectTypeOf<Backing>().toEqualTypeOf<Schemas['ScreenerBacking']>();
    expectTypeOf<RepaymentPriority>().toEqualTypeOf<Schemas['ScreenerRepaymentPriority']>();
    expectTypeOf<InterestFrequency>().toEqualTypeOf<Schemas['ScreenerInterestFrequency']>();
    expectTypeOf<Structure>().toEqualTypeOf<Schemas['ScreenerStructure']>();
    expectTypeOf<Notch>().toEqualTypeOf<Schemas['ScreenerNotch']>();
    expectTypeOf<VolumePeriod>().toEqualTypeOf<Schemas['ScreenerVolumePeriod']>();

    expectTypeOf<Percent>().toEqualTypeOf<Schemas['Percent']>();
    expectTypeOf<RatingView>().toEqualTypeOf<Schemas['ScreenerRating']>();
    expectTypeOf<LastTradeView>().toEqualTypeOf<Schemas['ScreenerLastTrade']>();
    expectTypeOf<BondView>().toEqualTypeOf<Schemas['ScreenerBond']>();
    expectTypeOf<GradeNotch>().toEqualTypeOf<Schemas['ScreenerGradeNotch']>();
    expectTypeOf<IssuerGroupView>().toEqualTypeOf<Schemas['ScreenerIssuerGroup']>();
    expectTypeOf<BondPageView>().toEqualTypeOf<Schemas['ScreenerBondPage']>();
    expectTypeOf<FacetsView>().toEqualTypeOf<Schemas['ScreenerFacets']>();
    expectTypeOf<BondDetailView>().toEqualTypeOf<Schemas['ScreenerBondDetail']>();
    expectTypeOf<VolumesView>().toEqualTypeOf<Schemas['ScreenerVolumes']>();
    expectTypeOf<AmountsView>().toEqualTypeOf<Schemas['ScreenerAmounts']>();
    expectTypeOf<PaymentView>().toEqualTypeOf<Schemas['ScreenerPayment']>();
    expectTypeOf<PaymentRepairView>().toEqualTypeOf<Schemas['ScreenerPaymentRepair']>();
    expectTypeOf<ScheduleNoteView>().toEqualTypeOf<Schemas['ScreenerScheduleNote']>();

    // Decision 0012: the read OpenAPI 1.5.0 properties, named one by one.
    type Detail = Schemas['ScreenerBondDetail'];
    expectTypeOf<DataAgeView>().toEqualTypeOf<
      Pick<Schemas['ScreenerBondPage'], 'latestTradeAgeDays' | 'stale'>
    >();
    expectTypeOf<DataAgeView>().toEqualTypeOf<
      Pick<Schemas['ScreenerFacets'], 'latestTradeAgeDays' | 'stale'>
    >();
    expectTypeOf<OutstandingFaceValueView | null>().toEqualTypeOf<Detail['outstandingFaceValue']>();
    expectTypeOf<YouGetBackView | null>().toEqualTypeOf<Detail['cashFlows']['youGetBack']>();
    expectTypeOf<LiquidityStatisticsView>().toEqualTypeOf<
      Schemas['ScreenerVolumes']['statistics']
    >();

    // Decision 0017: the read OpenAPI 1.8.0 yield schemas, named one by one.
    expectTypeOf<YieldReason>().toEqualTypeOf<Schemas['ScreenerYieldReason']>();
    expectTypeOf<YieldCompounding>().toEqualTypeOf<Schemas['ScreenerYieldCompounding']>();
    expectTypeOf<YieldFigureView>().toEqualTypeOf<Schemas['ScreenerYieldFigure']>();
    expectTypeOf<YieldFigureView>().toEqualTypeOf<Schemas['ScreenerBond']['ytm']>();
    expectTypeOf<BondYieldView>().toEqualTypeOf<Schemas['ScreenerBondYield']>();
    expectTypeOf<BondYieldView>().toEqualTypeOf<Detail['yieldToMaturity']>();

    // Decision 0019: the read OpenAPI 1.10.0 price basis schemas.
    expectTypeOf<PriceBasis>().toEqualTypeOf<Schemas['ScreenerPriceBasis']>();
    expectTypeOf<PriceBasisSource>().toEqualTypeOf<Schemas['ScreenerPriceBasisSource']>();

    // Decision 0018: the read OpenAPI 1.9.0 schemas, named one by one.
    expectTypeOf<TaxTreatment>().toEqualTypeOf<Schemas['ScreenerTaxTreatment']>();
    expectTypeOf<SharesListed>().toEqualTypeOf<Schemas['ScreenerSharesListed']>();
    expectTypeOf<OptionTermsView>().toEqualTypeOf<Schemas['ScreenerOptionTerms']>();
    expectTypeOf<GuarantorView>().toEqualTypeOf<Schemas['ScreenerGuarantor']>();

    // Decision 0045: the read OpenAPI 1.18.0 trading chart.
    expectTypeOf<TradingChartView>().toEqualTypeOf<Schemas['ScreenerTradingChart']>();
    expectTypeOf<ChartDayView>().toEqualTypeOf<Schemas['ScreenerChartDay']>();
    expectTypeOf<ChartPaneView>().toEqualTypeOf<Schemas['ScreenerChartPane']>();

    expectTypeOf<NeighbourView>().toEqualTypeOf<Schemas['ScreenerNeighbour']>();
    expectTypeOf<BondPositionView>().toEqualTypeOf<Schemas['ScreenerBondPosition']>();
    expectTypeOf<Awaited<ReturnType<ScreenerClient['getPosition']>>>().toEqualTypeOf<
      Ok200<'getScreenerBondPosition'>
    >();

    expectTypeOf<Awaited<ReturnType<ScreenerClient['listBonds']>>>().toEqualTypeOf<
      Ok200<'listScreenerBonds'>
    >();
    expectTypeOf<Awaited<ReturnType<ScreenerClient['getFacets']>>>().toEqualTypeOf<
      Ok200<'getScreenerFacets'>
    >();
    expectTypeOf<Awaited<ReturnType<ScreenerClient['getBondDetail']>>>().toEqualTypeOf<
      Ok200<'getScreenerBondDetail'>
    >();
    expectTypeOf<Awaited<ReturnType<ScreenerClient['getVolumes']>>>().toEqualTypeOf<
      Ok200<'getScreenerVolumes'>
    >();
  });
});
