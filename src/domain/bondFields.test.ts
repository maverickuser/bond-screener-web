// U-WEB-41 (decision 0018): the text of the bond page's data fields and of the option flag, each
// chosen by the API's nulls, booleans and enums, with every value as sent.
import { describe, expect, it } from 'vitest';
import {
  bondFieldRows,
  formerNamesText,
  guarantorText,
  optionFlag,
  optionLine,
  sharesListedText,
  taxText,
  taxTreatmentText,
} from './bondFields';
import type { GuarantorView, OptionTermsView } from './viewTypes';

const OPTION: OptionTermsView = {
  firstDate: '2027-02-15',
  firstDatePassed: false,
  dates: '15-02-2027',
  deadline: 'On 15-02-2027',
  notice: '21 days',
  priceBasis: 'At par',
};

const EMPTY_OPTION: OptionTermsView = {
  firstDate: null,
  firstDatePassed: null,
  dates: null,
  deadline: null,
  notice: null,
  priceBasis: null,
};

const EMPTY_DETAIL: Parameters<typeof bondFieldRows>[0] = {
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
};

/** guarantor returns a guarantor of `kind` with `name` and `percent`. */
function guarantor(
  kind: GuarantorView['kind'],
  name: string | null = null,
  percent: number | null = null,
): GuarantorView {
  return { kind, name, percent, nature: null, details: null };
}

describe('bond page field text', () => {
  it('names the listed shares and the tax treatment for each enum', () => {
    expect([
      sharesListedText('LISTED'),
      sharesListedText('NOT_LISTED'),
      sharesListedText('NOT_KNOWN'),
    ]).toEqual(['Shares listed', 'Shares not listed', 'Not known']);
    expect([
      taxTreatmentText('TAX_FREE'),
      taxTreatmentText('TAXABLE'),
      taxTreatmentText('NOT_KNOWN'),
    ]).toEqual(['Tax-free', 'Taxable', 'Not known']);
  });

  it('words the tax with its section only when tax-free', () => {
    expect(taxText({ taxFree: true, incomeTaxSection: '10(15)' })).toBe('Tax-free, 10(15)');
    expect(taxText({ taxFree: true, incomeTaxSection: null })).toBe('Tax-free');
    expect(taxText({ taxFree: false, incomeTaxSection: '10(15)' })).toBe('Taxable');
    expect(taxText({ taxFree: null, incomeTaxSection: null })).toBe('Not on record');
  });

  it('names only a company or government guarantor, with the percent when sent', () => {
    expect(guarantorText(guarantor('CORPORATE', 'Acme Holdings', 100))).toBe(
      'Acme Holdings · 100%',
    );
    expect(guarantorText(guarantor('CORPORATE'))).toBe('Company guarantee');
    expect(guarantorText(guarantor('GOVERNMENT', 'State of Example'))).toBe('State of Example');
    expect(guarantorText(guarantor('GOVERNMENT', null, 50.5))).toBe('Government guarantee · 50.5%');
    expect(guarantorText(guarantor('PERSONAL', 'A Person'))).toBe('Personal guarantee');
    expect(guarantorText(guarantor('PERSONAL', null, 25))).toBe('Personal guarantee · 25%');
    expect(guarantorText(guarantor('OTHER', 'A Name'))).toBe('Guarantee');
    expect(guarantorText(guarantor('OTHER', null, 10))).toBe('Guarantee · 10%');
  });

  it.each([
    ['call', 'Callable on 15 Feb 2027', 'First call date 15 Feb 2027 has passed', 'Callable'],
    ['put', 'Puttable on 15 Feb 2027', 'First put date 15 Feb 2027 has passed', 'Puttable'],
  ] as const)('flags a %s option by the API boolean alone', (kind, on, passed, able) => {
    expect(optionFlag(OPTION, kind)).toBe(on);
    expect(optionFlag({ ...OPTION, firstDatePassed: true }, kind)).toBe(passed);
    expect(optionFlag(EMPTY_OPTION, kind)).toBe(`${able} (see terms)`);
    expect(optionFlag({ ...OPTION, firstDatePassed: null }, kind)).toBe(`${able} (see terms)`);
    expect(optionFlag(null, kind)).toBeNull();
    // A date long past with the boolean false still reads "on": no date is compared
    expect(optionFlag({ ...OPTION, firstDate: '2001-01-01' }, kind)).toBe(`${able} on 1 Jan 2001`);
  });

  it('starts an option line with the flag and words each null', () => {
    expect(optionLine(OPTION, 'call')).toEqual([
      'Callable on 15 Feb 2027',
      'Dates: 15-02-2027',
      'Deadline: On 15-02-2027',
      'Notice: 21 days',
      'Price basis: At par',
    ]);
    expect(optionLine(EMPTY_OPTION, 'put')).toEqual([
      'Puttable (see terms)',
      'Dates: Not on record',
      'Deadline: Not on record',
      'Notice: Not on record',
      'Price basis: Not on record',
    ]);
    expect(optionLine(null, 'put')).toBeNull();
  });

  it('joins the former names, and gives nothing for none', () => {
    expect(formerNamesText(['Old One', 'Old Two'])).toBe('Old One, Old Two');
    expect(formerNamesText([])).toBeNull();
  });

  it('shows every null as "Not on record", with no former names, guarantor or option row', () => {
    const rows = bondFieldRows(EMPTY_DETAIL);
    expect(rows.map((row) => row.label)).toEqual([
      'Bond name',
      'BSE short name',
      'Macro-economic sector',
      'Sector',
      'Industry',
      'Basic industry',
      'CIN',
      'Issuer’s shares',
      'Issuer nature',
      'Mode of issue',
      'Subscription open',
      'Scheduled close',
      'Actual close',
      'Tax',
      'Guarantee',
      'Redemption type',
    ]);
    for (const row of rows) {
      expect(row.value).toBe(row.label === 'Issuer’s shares' ? 'Not known' : 'Not on record');
    }
  });

  it('gives a row per guarantor and per option on record', () => {
    const rows = bondFieldRows({
      ...EMPTY_DETAIL,
      names: { bondName: 'B', bseShortName: 'S', formerIssuerNames: ['Old'] },
      guarantee: { status: 'Guaranteed', guarantors: [guarantor('PERSONAL'), guarantor('OTHER')] },
      redemption: { type: 'Full', defaulted: null, callOption: OPTION, putOption: EMPTY_OPTION },
    });
    const values = rows.map((row) => `${row.label}=${row.value}`);
    expect(values).toContain('Former issuer names=Old');
    expect(values.slice(-6)).toEqual([
      'Guarantee=Guaranteed',
      'Guarantor=Personal guarantee',
      'Guarantor=Guarantee',
      'Redemption type=Full',
      'Call option=Callable on 15 Feb 2027',
      'Put option=Puttable (see terms)',
    ]);
  });
});
