// U-WEB-69 and U-WEB-74 (decision 0045): the trading chart's tiles, price-basis line and table
// render the API's `chart` of the Playwright fixtures, for a bond and for its issuer.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import highPrice from '../../tests/e2e/fixtures/volumes-6m-high-price.json';
import earlierPrice from '../../tests/e2e/fixtures/volumes-friday-monday.json';
import hiddenYield from '../../tests/e2e/fixtures/volumes-hidden-yield.json';
import issuer from '../../tests/e2e/fixtures/volumes-issuer-3m.json';
import noClose from '../../tests/e2e/fixtures/volumes-no-close.json';
import notTraded from '../../tests/e2e/fixtures/volumes-not-traded.json';
import sizeFilter from '../../tests/e2e/fixtures/volumes-size-filter.json';
import type { TradingChartView, VolumeScope } from '../domain/viewTypes';
import { PriceBasisLine, TradingChartTable } from './TradingChartTable';
import { TradingChartTiles } from './TradingChartTiles';

afterEach(() => {
  cleanup();
});

/** chartOf returns a fixture's chart; JSON imports widen the enums to string, and C-WEB-02 checks them. */
function chartOf(fixture: { readonly chart: unknown }): TradingChartView {
  return fixture.chart as TradingChartView;
}

/** tilesText renders the tiles and returns each one's label, value and lines. */
function tilesText(fixture: { readonly chart: unknown }, scope: VolumeScope): string[][] {
  const { container } = render(<TradingChartTiles chart={chartOf(fixture)} scope={scope} />);
  return [...container.querySelectorAll('.chart-tile')].map((tile) => [
    tile.querySelector('dt')?.textContent ?? '',
    tile.querySelector('dd')?.firstChild?.textContent ?? '',
    ...[...tile.querySelectorAll('small')].map((line) => line.textContent ?? ''),
  ]);
}

/** rowsText renders the table and returns its text, row by row and cell by cell. */
function rowsText(fixture: { readonly chart: unknown }, scope: VolumeScope): string[][] {
  render(<TradingChartTable chart={chartOf(fixture)} scope={scope} />);
  return screen
    .getAllByRole('row', { hidden: true })
    .map((row) => [...row.children].map((cell) => cell.textContent ?? ''));
}

describe('U-WEB-69 TradingChartTiles', () => {
  it('renders four tiles, each a term with its value and lines', () => {
    expect(tilesText(highPrice, 'BOND')).toEqual([
      ['Last price', '₹10,12,345.67', 'on 27 Nov 2026', '+0.24% since 28 May 2026'],
      ['Yield to maturity', '8.48%', '−0.17 percentage points since 28 May 2026'],
      ['Bonds traded', '619', 'typical day 4'],
      ['Days traded', '132 of 132', 'last trade 27 Nov 2026'],
    ]);
    expect(screen.getAllByRole('term')).toHaveLength(4);
  });

  it('shows a hidden latest yield as its short reason, with no number', () => {
    expect(tilesText(hiddenYield, 'BOND')[1]).toEqual([
      'Yield to maturity',
      'Not applicable',
      'Outside the range we show',
    ]);
  });

  it('says there is no price when no traded day has a close', () => {
    expect(tilesText(noClose, 'BOND')[0]).toEqual(['Last price', 'No price on record']);
  });

  it('dates a price from before the last trade with its own date', () => {
    const tiles = tilesText(earlierPrice, 'BOND');
    expect(tiles[0]?.[2]).toBe('on 16 Nov 2026');
    expect(tiles[3]?.[2]).toBe('last trade 18 Nov 2026');
  });

  it('renders two tiles for the issuer and for a window without a trade', () => {
    expect(tilesText(issuer, 'ISSUER')).toEqual([
      ['Bonds traded', '284', 'typical day 6'],
      ['Days traded', '44 of 66', 'last trade 27 Nov 2026'],
    ]);
    cleanup();
    expect(tilesText(notTraded, 'BOND').map((tile) => tile[0])).toEqual([
      'Bonds traded',
      'Days traded',
    ]);
  });
});

describe('U-WEB-69 PriceBasisLine', () => {
  it('renders the line for a bond, and nothing for the issuer or a clean basis', () => {
    const { container, rerender } = render(
      <PriceBasisLine chart={chartOf(highPrice)} scope="BOND" />,
    );
    expect(container.textContent).toBe(
      'BSE price includes interest earned since the last payment (worked out from its price history)',
    );
    rerender(<PriceBasisLine chart={chartOf(highPrice)} scope="ISSUER" />);
    expect(container.childElementCount).toBe(0);
    rerender(<PriceBasisLine chart={chartOf(hiddenYield)} scope="BOND" />);
    expect(container.childElementCount).toBe(0);
  });
});

describe('U-WEB-74 TradingChartTable', () => {
  it('has six columns and a row per day for a bond, with dashes and "Not applicable"', () => {
    const rows = rowsText(hiddenYield, 'BOND');
    expect(screen.getByText('Show as a table')).toBeDefined();
    expect(rows).toHaveLength(67);
    expect(rows.slice(0, 3)).toEqual([
      ['Date', 'Bonds traded', 'Price', 'YTM', 'Trades', 'Turnover'],
      ['28 Aug 2026', '0', '–', '–', '–', '–'],
      ['31 Aug 2026', '5', '₹997.12', '9.46%', '2', '₹4,985.60'],
    ]);
    expect(rows[65]).toEqual(['26 Nov 2026', '6', '₹998.25', 'Not applicable', '2', '₹5,989.50']);
    expect(screen.getAllByRole('rowheader', { hidden: true })).toHaveLength(66);
  });

  it('has a dash for a price and turnover the exchange did not record', () => {
    const row = rowsText(noClose, 'BOND').find((cells) => cells[0] === '1 Sep 2026');
    expect(row).toEqual(['1 Sep 2026', '6', '–', 'Not applicable', '3', '–']);
  });

  it('marks the days outside the reader’s range', () => {
    const marked = rowsText(sizeFilter, 'BOND').filter(([date]) =>
      date?.endsWith(' (outside your range)'),
    );
    expect(marked).toHaveLength(19);
    expect(marked[0]?.[0]).toBe('31 Aug 2026 (outside your range)');
  });

  it('has the date and bonds traded only for the issuer', () => {
    const rows = rowsText(issuer, 'ISSUER');
    expect(rows.slice(0, 3)).toEqual([
      ['Date', 'Bonds traded'],
      ['28 Aug 2026', '0'],
      ['31 Aug 2026', '11'],
    ]);
  });
});
