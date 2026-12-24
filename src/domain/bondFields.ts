// The bond page's data fields and the option flag (LLD 3.1 and 4.2, decision 0018). Every value is
// the API's, shown as sent, with "Not on record" for a null. Each template is chosen by a null, a
// boolean or an enum the API sent, or by an empty list: no date is compared and nothing is computed.
import { formatDate, formatNumber, NOT_ON_RECORD } from './format';
import type { SharesListed, TaxTreatment } from './enums';
import type { BondDetailView, GuarantorView, OptionTermsView } from './viewTypes';

/** SHARES_LISTED_TEXT names whether the issuer's shares are listed. */
const SHARES_LISTED_TEXT: Readonly<Record<SharesListed, string>> = {
  LISTED: 'Shares listed',
  NOT_LISTED: 'Shares not listed',
  NOT_KNOWN: 'Not known',
};

/** TAX_TREATMENT_TEXT names a row's tax treatment. */
const TAX_TREATMENT_TEXT: Readonly<Record<TaxTreatment, string>> = {
  TAX_FREE: 'Tax-free',
  TAXABLE: 'Taxable',
  NOT_KNOWN: 'Not known',
};

/** sharesListedText returns the text of a row's or the details' `sharesListed`. */
export function sharesListedText(value: SharesListed): string {
  return SHARES_LISTED_TEXT[value];
}

/** taxTreatmentText returns the text of a row's `taxTreatment`. */
export function taxTreatmentText(value: TaxTreatment): string {
  return TAX_TREATMENT_TEXT[value];
}

/** taxText returns "Tax-free" with its income-tax section when sent, "Taxable" or "Not on record". */
export function taxText(tax: BondDetailView['tax']): string {
  if (tax.taxFree === null) {
    return NOT_ON_RECORD;
  }
  if (!tax.taxFree) {
    return 'Taxable';
  }
  return tax.incomeTaxSection === null ? 'Tax-free' : `Tax-free, ${tax.incomeTaxSection}`;
}

/** guarantorName names a guarantor by its kind; only a company or government is named. */
function guarantorName({ kind, name }: GuarantorView): string {
  switch (kind) {
    case 'CORPORATE':
      return name ?? 'Company guarantee';
    case 'GOVERNMENT':
      return name ?? 'Government guarantee';
    case 'PERSONAL':
      return 'Personal guarantee';
    case 'OTHER':
      return 'Guarantee';
  }
}

/** guarantorText returns the guarantor's name or kind, then " · {percent}%" when sent. */
export function guarantorText(guarantor: GuarantorView): string {
  const name = guarantorName(guarantor);
  return guarantor.percent === null ? name : `${name} · ${formatNumber(guarantor.percent)}%`;
}

/** OptionKind is a call option (the issuer may repay early) or a put (the holder may sell back). */
export type OptionKind = 'call' | 'put';

/** OPTION_WORDS are the words of each kind of option. */
const OPTION_WORDS: Readonly<Record<OptionKind, { readonly able: string; readonly noun: string }>> =
  {
    call: { able: 'Callable', noun: 'call' },
    put: { able: 'Puttable', noun: 'put' },
  };

/**
 * optionFlag returns the option flag, or null without an option. The template follows the API's
 * `firstDatePassed` alone; without a first date (or that boolean) it points to the terms.
 */
export function optionFlag(option: OptionTermsView | null, kind: OptionKind): string | null {
  if (option === null) {
    return null;
  }
  const { able, noun } = OPTION_WORDS[kind];
  if (option.firstDate === null || option.firstDatePassed === null) {
    return `${able} (see terms)`;
  }
  const date = formatDate(option.firstDate);
  return option.firstDatePassed ? `First ${noun} date ${date} has passed` : `${able} on ${date}`;
}

/** optionLine returns the option's flag and then its texts as sent, or null without an option. */
export function optionLine(
  option: OptionTermsView | null,
  kind: OptionKind,
): readonly [string, ...string[]] | null {
  const flag = optionFlag(option, kind);
  if (option === null || flag === null) {
    return null;
  }
  return [
    flag,
    `Dates: ${option.dates ?? NOT_ON_RECORD}`,
    `Deadline: ${option.deadline ?? NOT_ON_RECORD}`,
    `Notice: ${option.notice ?? NOT_ON_RECORD}`,
    `Price basis: ${option.priceBasis ?? NOT_ON_RECORD}`,
  ];
}

/** formerNamesText returns the issuer's former names joined, or null for an empty list. */
export function formerNamesText(names: readonly string[]): string | null {
  return names.length === 0 ? null : names.join(', ');
}

/** BondFieldRow is one Bond details row: its label, value and any lines under the value. */
export interface BondFieldRow {
  readonly label: string;
  readonly value: string;
  readonly sub: readonly string[];
}

/** field returns a row of one value, "Not on record" for a null. */
function field(label: string, value: string | null): BondFieldRow {
  return { label, value: value ?? NOT_ON_RECORD, sub: [] };
}

/** optionRows returns the option's row, or none for a null option. */
function optionRows(label: string, option: OptionTermsView | null, kind: OptionKind) {
  const line = optionLine(option, kind);
  if (line === null) {
    return [];
  }
  const [value, ...sub] = line;
  return [{ label, value, sub }];
}

/**
 * bondFieldRows returns the Bond details rows of decision 0018 in the order of LLD 4.2: names,
 * the four industry levels (coarsest first), the issuer, the issue, tax, the guarantee with one row
 * per guarantor, and redemption with a row for each option on record.
 */
export function bondFieldRows(
  detail: Pick<BondDetailView, 'names' | 'issuer' | 'issue' | 'tax' | 'guarantee' | 'redemption'>,
): BondFieldRow[] {
  const { names, issuer, issue, guarantee, redemption } = detail;
  const formerNames = formerNamesText(names.formerIssuerNames);
  return [
    field('Bond name', names.bondName),
    field('BSE short name', names.bseShortName),
    ...(formerNames === null ? [] : [field('Former issuer names', formerNames)]),
    field('Macro-economic sector', issuer.industry.macro),
    field('Sector', issuer.industry.sector),
    field('Industry', issuer.industry.industry),
    field('Basic industry', issuer.industry.basicIndustry),
    field('CIN', issuer.cin),
    field('Issuer’s shares', sharesListedText(issuer.sharesListed)),
    field('Issuer nature', issuer.nature),
    field('Mode of issue', issue.mode),
    field('Subscription open', formatDate(issue.scheduledOpeningDate)),
    field('Scheduled close', formatDate(issue.scheduledClosingDate)),
    field('Actual close', formatDate(issue.actualClosingDate)),
    field('Tax', taxText(detail.tax)),
    field('Guarantee', guarantee.status),
    ...guarantee.guarantors.map((guarantor) => field('Guarantor', guarantorText(guarantor))),
    field('Redemption type', redemption.type),
    ...optionRows('Call option', redemption.callOption, 'call'),
    ...optionRows('Put option', redemption.putOption, 'put'),
  ];
}
