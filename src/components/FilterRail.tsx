// The filter rail (LLD 4.2, AC-4, AC-5, AC-7): the design's sections of chips, ranges, the issuer
// and industry filters and the two flags. Every count comes from the facets.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  BACKINGS,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  SHARES_LISTED,
  STRUCTURES,
  TAX_TREATMENTS,
} from '../domain/enums';
import type { TopicId } from '../domain/explanations';
import {
  emptyFilters,
  type BoundRange,
  type RangeKind,
  type ScreenerFilters,
} from '../domain/filters';
import { formatNumber } from '../domain/format';
import { histogramBars } from '../domain/histogram';
import {
  BACKING_LABELS,
  INTEREST_FREQUENCY_LABELS,
  ISSUER_TYPE_LABELS,
  RATING_AGENCY_CHIP_LABELS,
  RATING_GRADE_CHIP_LABELS,
  REPAYMENT_PRIORITY_LABELS,
  SHARES_LISTED_CHIP_LABELS,
  STRUCTURE_LABELS,
  TAX_TREATMENT_CHIP_LABELS,
} from '../domain/labels';
import { toggleValue, type ListField } from '../domain/tags';
import type { FacetsView } from '../domain/viewTypes';
import { Chip, ChipGroup } from './ChipGroup';
import { IndustryFilter } from './IndustryFilter';
import { InfoButton } from './InfoButton';
import { IssuerFilter } from './IssuerFilter';
import { PriceFilter } from './PriceFilter';
import { RangeFilter } from './RangeFilter';

/** AGENCY_NOTE explains why agency counts can add up to more than the match count. */
export const AGENCY_NOTE = 'A bond rated by several agencies is counted under each';

/** FacetGroup names a facets chip group the rail shows. */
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

/** CHIP_GROUPS describe the nine chip groups, keyed by their facets group. */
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
  taxTreatment: ['Tax treatment', 'taxTreatments', TAX_TREATMENTS, TAX_TREATMENT_CHIP_LABELS],
  sharesListed: ["Issuer's shares", 'sharesListed', SHARES_LISTED, SHARES_LISTED_CHIP_LABELS],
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

/**
 * RailSection renders one section that opens and closes under its title, with the number of the
 * filter values chosen in it, and an info button beside the title when given. It starts open when
 * `open` is true or something in it is chosen.
 */
function RailSection({
  title,
  topic,
  chosen,
  open = false,
  children,
}: {
  readonly title: string;
  readonly topic?: TopicId;
  readonly chosen: number;
  readonly open?: boolean;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  const [initiallyOpen] = useState(open || chosen > 0);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const active = chosen > 0;
  // A preset or Back that chooses something in a closed section opens it
  useEffect(() => {
    if (active && detailsRef.current !== null) {
      detailsRef.current.open = true;
    }
  }, [active]);
  return (
    <section className="rail-section" aria-labelledby={headingId}>
      <details ref={detailsRef} open={initiallyOpen}>
        <summary>
          <h2 id={headingId}>{title}</h2>
          {chosen > 0 && (
            <span className="rail-count">
              {chosen}
              <span className="visually-hidden"> chosen</span>
            </span>
          )}
        </summary>
        <div className="rail-body">{children}</div>
      </details>
      {/* After the disclosure in Tab order, as it is placed to the title's right */}
      {topic !== undefined && <InfoButton topic={topic} />}
    </section>
  );
}

/**
 * MATURITY_CHOICES are the one-tap times to maturity (decision 0043), each a bound pair of the
 * years range, so it uses the same URL parameters; a top of 10 means no upper bound.
 */
export const MATURITY_CHOICES: readonly (readonly [label: string, range: BoundRange])[] = [
  ['Up to 1 year', ['0', '1']],
  ['1–3 years', ['1', '3']],
  ['3–5 years', ['3', '5']],
  ['5 years or more', ['5', '10']],
];

/** MaturityChoices renders the one-tap chips; pressing the chosen one again clears the range. */
function MaturityChoices({
  value,
  onChange,
}: {
  readonly value: BoundRange;
  readonly onChange: (value: BoundRange) => void;
}) {
  return (
    <div className="chips maturity-choices" role="group" aria-label="Matures in">
      {MATURITY_CHOICES.map(([label, range]) => {
        const pressed = String(value) === String(range);
        return (
          <Chip
            key={label}
            label={label}
            count={undefined}
            pressed={pressed}
            onToggle={() => {
              onChange(pressed ? emptyFilters().maturityYears : range);
            }}
          />
        );
      })}
    </div>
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
  /** chosenRange is 1 when a range differs from its value with no filter. */
  const chosenRange = (kind: 'coupon' | 'maturityYears' | 'price') =>
    String(filters[kind]) === String(emptyFilters()[kind]) ? 0 : 1;
  return (
    <div className="filter-rail">
      <RailSection
        title="Credit rating"
        topic="rating"
        chosen={filters.ratingGrades.length + filters.ratingAgencies.length}
        open
      >
        {chips('ratingGrade')}
        {chips('ratingAgency')}
      </RailSection>
      <RailSection title="Coupon" chosen={chosenRange('coupon')}>
        {range('coupon')}
      </RailSection>
      <RailSection title="Price" chosen={chosenRange('price')} open>
        <PriceFilter
          value={filters.price}
          edges={facets?.priceHistogram.bins.map((bin) => bin.from) ?? null}
          unknownCount={facets?.priceHistogram.unknownCount ?? null}
          onChange={(price) => {
            onChange({ ...filters, price });
          }}
        />
      </RailSection>
      <RailSection
        title="Time to maturity"
        chosen={chosenRange('maturityYears') + Number(filters.includeMatured)}
        open
      >
        <MaturityChoices
          value={filters.maturityYears}
          onChange={(maturityYears) => {
            onChange({ ...filters, maturityYears });
          }}
        />
        {range('maturityYears')}
        <FlagField
          label="Include bonds that have already matured"
          checked={filters.includeMatured}
          onChange={(includeMatured) => {
            onChange({ ...filters, includeMatured });
          }}
        />
      </RailSection>
      <RailSection
        title="Issuer"
        chosen={filters.issuers.length + filters.issuerTypes.length + filters.sharesListed.length}
        open
      >
        <IssuerFilter
          issuers={facets?.issuers ?? null}
          selected={filters.issuers}
          search={issuerSearch}
          onSearchChange={onIssuerSearchChange}
          onToggle={toggle('issuers')}
        />
        {chips('issuerType')}
        {chips('sharesListed')}
      </RailSection>
      <RailSection
        title="Industry"
        chosen={filters.industries.length + Number(filters.industryNotKnown)}
      >
        <IndustryFilter
          industries={facets?.industries ?? null}
          notKnownCount={facets?.industryNotKnownCount}
          selected={filters.industries}
          notKnown={filters.industryNotKnown}
          onToggle={toggle('industries')}
          onNotKnownChange={(industryNotKnown) => {
            onChange({ ...filters, industryNotKnown });
          }}
        />
      </RailSection>
      <RailSection
        title="Security and seniority"
        chosen={filters.security.length + filters.seniority.length}
      >
        {chips('security')}
        {chips('seniority')}
      </RailSection>
      <RailSection
        title="Interest payout and structure"
        chosen={filters.interestFrequencies.length + filters.structures.length}
      >
        {chips('interestFrequency')}
        {chips('structure')}
      </RailSection>
      <RailSection
        title="More filters"
        chosen={
          filters.taxTreatments.length +
          Number(filters.hideDefaults) +
          Number(filters.creditEnhanced)
        }
      >
        {chips('taxTreatment')}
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
      </RailSection>
    </div>
  );
}
