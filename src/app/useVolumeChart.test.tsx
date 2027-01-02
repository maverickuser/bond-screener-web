// U-WEB-73 (decision 0045): the trading chart on the chart's call state. Each choice sends one call
// and aborts the one it replaces, whose late answer or failure changes nothing.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import everyDay from '../../tests/e2e/fixtures/volumes-every-day.json';
import issuer from '../../tests/e2e/fixtures/volumes-issuer-3m.json';
import type { VolumesRequest } from '../api/queries';
import { TradingChart } from '../components/TradingChart';
import type { VolumesView } from '../domain/viewTypes';
import type { AppDeps } from './deps';
import { useVolumeChart } from './useVolumeChart';

/** Call is one series call, settled by the test. */
interface Call {
  readonly request: VolumesRequest;
  readonly signal: AbortSignal;
  readonly resolve: (answer: VolumesView) => void;
  readonly reject: (error: Error) => void;
}

let calls: Call[] = [];
beforeEach(() => {
  calls = [];
});
afterEach(cleanup);

/** DEPS are the page's dependencies, of which the chart uses the series call only. */
const DEPS = {
  client: {
    getVolumes: (request: VolumesRequest, signal: AbortSignal) =>
      new Promise<VolumesView>((resolve, reject) => {
        calls.push({ request, signal, resolve, reject });
      }),
  },
} as unknown as AppDeps;

/** Chart is the trading chart as a page will use it. */
function Chart() {
  return <TradingChart {...useVolumeChart(DEPS, 'INEA00000001', true)} issuerBondCount={4} />;
}

/** call returns the call at `index`, which the test expects. */
function call(index: number): Call {
  const found = calls[index];
  if (found === undefined) {
    throw new Error(`no call ${index}`);
  }
  return found;
}

describe('U-WEB-73: the trading chart’s calls', () => {
  it('sends one call per choice, starting with 3 months, and aborts the one it replaces', () => {
    render(<Chart />);
    for (const period of ['1W', '1M', '3M', '6M']) {
      fireEvent.click(screen.getByRole('button', { name: period }));
    }
    fireEvent.click(screen.getByLabelText('All 4 of the issuer’s bonds'));
    expect(calls.map(({ request }) => [request.scope, request.period, request.bucket])).toEqual([
      ['BOND', '3M', 'DAY'],
      ['BOND', '1W', 'DAY'],
      ['BOND', '1M', 'DAY'],
      ['BOND', '3M', 'DAY'],
      ['BOND', '6M', 'DAY'],
      ['ISSUER', '6M', 'DAY'],
    ]);
    expect(calls.map(({ signal }) => signal.aborted)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it('ignores the late answer, or failure, of a replaced call', async () => {
    render(<Chart />);
    fireEvent.click(screen.getByRole('button', { name: '1M' }));
    fireEvent.click(screen.getByLabelText('All 4 of the issuer’s bonds'));
    await act(async () => {
      call(2).resolve(issuer as unknown as VolumesView);
      await Promise.resolve();
    });
    expect(screen.getAllByRole('term')).toHaveLength(2);
    await act(async () => {
      call(0).resolve(everyDay as unknown as VolumesView);
      call(1).reject(new Error('late'));
      await Promise.resolve();
    });
    expect(screen.getAllByRole('term')).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks again on Try again, and draws that answer', async () => {
    render(<Chart />);
    await act(async () => {
      call(0).reject(new Error('down'));
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(calls).toHaveLength(2);
    expect(call(1).request).toEqual(call(0).request);
    await act(async () => {
      call(1).resolve(everyDay as unknown as VolumesView);
      await Promise.resolve();
    });
    expect(screen.getAllByRole('term')).toHaveLength(4);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
