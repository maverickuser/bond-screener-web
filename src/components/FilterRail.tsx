// The filter rail (LLD 4.2, AC-4, AC-5, AC-7): the design's sections of chips, ranges, the issuer
// filter, the two flags and the disabled "needs data" entries. Every count comes from the facets.
import { useId, type ReactNode } from 'react';
import {
  BACKINGS,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  STRUCTURES,
} from '../domain/enums';
import type { TopicId } from '../domain/explanations';
import type { RangeKind, ScreenerFilters } from '../domain/filters';
import { formatNumber } from '../domain/format';
import { histogramBars } from '../domain/histogram';
import {
  BACKING_LABELS,
  INTEREST_FREQUENCY_LABELS,
  ISSUER_TYPE_LABELS,
  RATING_AGENCY_CHIP_LABELS,
  RATING_GRADE_CHIP_LABELS,
  REPAYMENT_PRIORITY_LABELS,
  STRUCTURE_LABELS,
} from '../domain/labels';
import { toggleValue, type ListField } from '../domain/tags';
import type { FacetsView } from '../domain/viewTypes';
import { ChipGroup } from './ChipGroup';
import { InfoButton } from './InfoButton';
import { IssuerFilter } from './IssuerFilter';
import { PriceFilter } from './PriceFilter';
import { RangeFilter } from './RangeFilter';

/** AGENCY_NOTE explains why agency counts can add up to more than the match count. */
export const AGENCY_NOTE = 'A bond rated by several agencies is counted under each';

/** NEEDS_DATA are the rail entries disabled until their data exists (AC-7). */
export const NEEDS_DATA = [
  'Industry',
  'Listing status',
  'Tax treatment',
  'Open for subscription',
] as const;

/** FacetGroup names a facets chip group; each has one chip group in the rail. */
type FacetGroup = keyof FacetsView['groups'];

/**
 * ChipGroupSpec is a chip group's legend, filter field, values, labels, and optional info topic and
 * note, in that order.
 */
type ChipGroupSpec = readonly [
  legend: string,
  field: Exclude<ListField, 'issuers'>,
  values: readonly string[],
  labels: Readonly<Record<string, string>>,
  topic?: TopicId | undefined,
  note?: string,
];

/** CHIP_GROUPS describe the seven chip groups, keyed by their facets group. */
const CHIP_GROUPS: Readonly<Record<FacetGroup, ChipGroupSpec>> = {
  ratingGrade: ['Rating grade', 'ratingGrades', RATING_GRADES, RATING_GRADE_CHIP_LABELS],
  ratingAgency: [
    'Rated by',
    'ratingAgencies',
    RATING_AGENCIES,
    RATING_AGENCY_CHIP_LABELS,
    undefined,
    AGENCY_NOTE,
  ],
  issuerType: ['Issuer type', 'issuerTypes', ISSUER_TYPES, ISSUER_TYPE_LABELS, 'issuerType'],
  security: ['Backing', 'security', BACKINGS, BACKING_LABELS, 'secured'],
  seniority: [
    'Repayment priority',
    'seniority',
    REPAYMENT_PRIORITIES,
    REPAYMENT_PRIORITY_LABELS,
    'senior',
  ],
  interestFrequency: [
    'How often interest is paid',
    'interestFrequencies',
    INTEREST_FREQUENCIES,
    INTEREST_FREQUENCY_LABELS,
    'interestFrequency',
  ],
  structure: ['Structure', 'structures', STRUCTURES, STRUCTURE_LABELS, 'structure'],
};

/** RANGES are each range's legend, unit, info topic and the noun of its unknown-count hint. */
const RANGES: Readonly<Record<RangeKind, readonly [string, string, TopicId, string]>> = {
  coupon: ['Coupon rate', '%', 'coupon', 'coupon'],
  maturityYears: ['Years to maturity', ' yrs', 'timeToMaturity', 'maturity date'],
};

/** FilterRailProps are the filters, the facets (null before they load), the issuer search and changes. */
export interface FilterRailProps {
  readonly filters: ScreenerFilters;
  readonly facets: FacetsView | null;
  readonly issuerSearch: string;
  readonly onIssuerSearchChange: (text: string) => void;
  readonly onChange: (filters: ScreenerFilters) => void;
}

/** RailSection renders one titled section, with an info button beside the heading when given. */
function RailSection({
  title,
  topic,
  children,
}: {
  readonly title: string;
  readonly topic?: TopicId;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section className="rail-section" aria-labelledby={headingId}>
      <div className="rail-heading">
        <h2 id={headingId}>{title}</h2>
        {topic !== undefined && <InfoButton topic={topic} />}
      </div>
      {children}
    </section>
  );
}

/** FlagField renders a checkbox for one flag filter, with an optional info button beside its label. */
function FlagField({
  label,
  checked,
  topic,
  onChange,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly topic?: TopicId;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <span className="flag-field">
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
        />
        {label}
      </label>
      {topic !== undefined && <InfoButton topic={topic} />}
    </span>
  );
}

/**
 * FilterRail renders every filter of the screener. Each change calls onChange with the whole new
 * filter set; typing in the issuer search calls onIssuerSearchChange only. It is not a landmark:
 * the layout's aside labelled "Filters", or the drawer's dialog, names the region it sits in.
 */
export function FilterRail({
  filters,
  facets,
  issuerSearch,
  onIssuerSearchChange,
  onChange,
}: FilterRailProps) {
  /** toggle returns a chip handler that toggles one value of a list filter. */
  const toggle = (field: ListField) => (value: string) => {
    onChange(toggleValue(filters, field, value));
  };
  /** chips renders the chip group of one facets group. */
  const chips = (group: FacetGroup) => {
    const [legend, field, values, labels, topic, note] = CHIP_GROUPS[group];
    return (
      <ChipGroup
        legend={legend}
        values={values}
        labels={labels}
        topic={topic}
        note={note}
        selected={filters[field]}
        counts={facets?.groups[group] ?? null}
        onToggle={toggle(field)}
      />
    );
  };
  /** range renders one range filter with its histogram and unknown count. */
  const range = (kind: RangeKind) => {
    const [legend, unit, topic, unknownNoun] = RANGES[kind];
    const histogram = kind === 'coupon' ? facets?.couponHistogram : facets?.maturityHistogram;
    return (
      <RangeFilter
        kind={kind}
        legend={legend}
        unit={unit}
        topic={topic}
        value={filters[kind]}
        bars={facets === null ? null : histogramBars(facets, kind, filters[kind])}
        unknownCount={histogram?.unknownCount ?? null}
        unknownNoun={unknownNoun}
        onChange={(next) => {
          onChange({ ...filters, [kind]: next });
        }}
      />
    );
  };
  return (
    <div className="filter-rail">
      <RailSection title="Credit rating" topic="rating">
        {chips('ratingGrade')}
        {chips('ratingAgency')}
      </RailSection>
      <RailSection title="Coupon">{range('coupon')}</RailSection>
      <RailSection title="Price">
        <PriceFilter
          value={filters.price}
          edges={facets?.priceHistogram.bins.map((bin) => bin.from) ?? null}
          unknownCount={facets?.priceHistogram.unknownCount ?? null}
          onChange={(price) => {
            onChange({ ...filters, price });
          }}
        />
      </RailSection>
      <RailSection title="Time to maturity">
        {range('maturityYears')}
        <FlagField
          label="Include bonds that have already matured"
          checked={filters.includeMatured}
          onChange={(includeMatured) => {
            onChange({ ...filters, includeMatured });
          }}
        />
      </RailSection>
      <RailSection title="Issuer">
        <IssuerFilter
          issuers={facets?.issuers ?? null}
          selected={filters.issuers}
          search={issuerSearch}
          onSearchChange={onIssuerSearchChange}
          onToggle={toggle('issuers')}
        />
        {chips('issuerType')}
      </RailSection>
      <RailSection title="Security and seniority">
        {chips('security')}
        {chips('seniority')}
      </RailSection>
      <RailSection title="Interest payout and structure">
        {chips('interestFrequency')}
        {chips('structure')}
      </RailSection>
      <RailSection title="More filters">
        <FlagField
          label="Hide bonds with a recorded payment default"
          checked={filters.hideDefaults}
          topic="paymentDefault"
          onChange={(hideDefaults) => {
            onChange({ ...filters, hideDefaults });
          }}
        />
        <FlagField
          label={
            facets === null
              ? 'Only bonds with credit enhancement (CE or SO rating)'
              : `Only bonds with credit enhancement (CE or SO rating) (${formatNumber(facets.creditEnhancedCount)})`
          }
          checked={filters.creditEnhanced}
          topic="creditEnhancement"
          onChange={(creditEnhanced) => {
            onChange({ ...filters, creditEnhanced });
          }}
        />
        <ul className="needs-data" aria-label="Not available yet">
          {NEEDS_DATA.map((entry) => (
            <li key={entry}>
              <button type="button" className="chip chip-needs-data" disabled>
                {entry} <em>needs data</em>
              </button>
            </li>
          ))}
        </ul>
      </RailSection>
    </div>
  );
}
