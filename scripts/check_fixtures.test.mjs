// C-WEB-02: every Playwright mock fixture validates against the OpenAPI copy's response schema for
// its operation and status (scripts/check_fixtures.mjs, LLD 5).
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { FIXTURES_DIR, OPENAPI_COPY, checkFixtures, responsePointer } from './check_fixtures.mjs';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '..');
const SCRIPT = join(import.meta.dirname, 'check_fixtures.mjs');
const COPY = join(ROOT, OPENAPI_COPY);
const FIXTURES = join(ROOT, FIXTURES_DIR);

let root;
let count = 0;

/**
 * fixturesWith copies the real fixtures into a new directory, applies `change` to the named one's
 * parsed body (or writes extra files from `extra`), and returns the directory.
 * @param {{ name?: string, change?: (body: any) => void, extra?: Record<string, unknown> }} options
 */
async function fixturesWith({ name, change = () => {}, extra = {} } = {}) {
  count += 1;
  const dir = join(root, `fixtures-${count}`);
  await mkdir(dir);
  for (const file of await readdir(FIXTURES)) {
    await copyFile(join(FIXTURES, file), join(dir, file));
  }
  if (name !== undefined) {
    const body = JSON.parse(await readFile(join(dir, name), 'utf8'));
    change(body);
    await writeFile(join(dir, name), JSON.stringify(body));
  }
  for (const [file, body] of Object.entries(extra)) {
    await writeFile(join(dir, file), JSON.stringify(body));
  }
  return dir;
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'check-fixtures-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('C-WEB-02: checkFixtures', () => {
  it('accepts every committed fixture', () => {
    expect(checkFixtures(COPY, FIXTURES)).toEqual([]);
  });

  it('rejects a bonds fixture with a renamed required field, naming the file, operation and path', async () => {
    const dir = await fixturesWith({
      name: 'bonds-page-1.json',
      change: (body) => {
        body.items[0].issuer_name = body.items[0].issuerName;
        delete body.items[0].issuerName;
      },
    });
    expect(checkFixtures(COPY, dir)).toEqual([
      "bonds-page-1.json (listScreenerBonds 200): /items/0 must have required property 'issuerName'",
    ]);
  });

  it('rejects a value outside an enum, a wrong type and a malformed date', async () => {
    const dir = await fixturesWith({
      name: 'groups-page-1.json',
      change: (body) => {
        body.volumePeriod = '2W';
        body.groups[0].bondCount = '3';
        body.asOfDate = '27/11/2026';
      },
    });
    const problems = checkFixtures(COPY, dir).join('\n');
    expect(problems).toContain(
      'groups-page-1.json (listScreenerBonds 200): /volumePeriod must be equal to one of the allowed values',
    );
    expect(problems).toContain('/groups/0/bondCount must be integer');
    expect(problems).toContain('/asOfDate must match format "date"');
  });

  it('checks facets fixtures against the facets schema, including its fixed group sizes', async () => {
    const dir = await fixturesWith({
      name: 'facets-filtered.json',
      change: (body) => {
        body.groups.ratingGrade.pop();
      },
    });
    expect(checkFixtures(COPY, dir)).toEqual([
      'facets-filtered.json (getScreenerFacets 200): /groups/ratingGrade must NOT have fewer than 7 items',
    ]);
  });

  it('decision 0012: the details fixtures cover every face-value basis, null, and every youGetBack', async () => {
    const files = (await readdir(FIXTURES)).filter((file) => file.startsWith('bond-detail'));
    const bodies = await Promise.all(
      files.map(async (file) => JSON.parse(await readFile(join(FIXTURES, file), 'utf8'))),
    );
    const bases = new Set(bodies.map((body) => body.outstandingFaceValue?.basis ?? null));
    const getBacks = new Set(
      bodies.map((body) => body.cashFlows.youGetBack?.comparedWithYouPay ?? null),
    );
    expect([...bases].sort()).toEqual(
      ['FULL_REDEMPTION', 'LAST_TRADE', 'ORIGINAL_FACE_VALUE', 'PARTIAL_REDEMPTION', null].sort(),
    );
    expect([...getBacks].sort()).toEqual(['LESS', 'MORE', 'SAME', null].sort());
  });

  it('decision 0017: the fixtures cover an available yield, every reason of a bond without one and NOT_YET_COMPUTED', async () => {
    const read = async (file) => JSON.parse(await readFile(join(FIXTURES, file), 'utf8'));
    const detailFiles = (await readdir(FIXTURES)).filter((file) => file.startsWith('bond-detail'));
    const records = (await Promise.all(detailFiles.map(read))).map((body) => body.yieldToMaturity);
    expect(new Set(records.map((record) => record.status))).toEqual(
      new Set(['AVAILABLE', 'UNAVAILABLE']),
    );
    expect(new Set(records.map((record) => record.reason))).toEqual(
      new Set([
        null,
        'OUT_OF_RANGE',
        'MATURED',
        'NO_PRICE',
        'NOT_YET_COMPUTED',
        'TOO_CLOSE_TO_MATURITY',
        'SCHEDULE_DIFFERS_FROM_TERMS',
      ]),
    );
    expect(records.some((record) => record.streetYield.reason === 'IRREGULAR_SCHEDULE')).toBe(true);
    const rows = (await read('bonds-page-1.json')).items.map((item) => item.ytm);
    expect(new Set(rows.map((figure) => figure.reason))).toEqual(
      new Set([null, 'OUT_OF_RANGE', 'MISSING_FUTURE_AMOUNTS', 'NOT_YET_COMPUTED']),
    );
    for (const figure of [...rows, ...records.map((record) => record.xirr)]) {
      expect(figure.value === null).toBe(figure.reason !== null);
      expect(figure.percent === null).toBe(figure.reason !== null);
    }
    for (const record of records) {
      expect(record.status === 'AVAILABLE').toBe(record.xirr.reason === null);
      expect(record.reason).toBe(record.xirr.reason);
    }
  });

  it('decision 0020: the too-close fixtures send the reason with no value or percent', async () => {
    const read = async (file) => JSON.parse(await readFile(join(FIXTURES, file), 'utf8'));
    const none = { value: null, percent: null, reason: 'TOO_CLOSE_TO_MATURITY' };
    const record = (await read('bond-detail-too-close.json')).yieldToMaturity;
    expect(record.status).toBe('UNAVAILABLE');
    for (const figure of [record.xirr, record.streetYield, record.vwapYield]) {
      expect(figure).toEqual(none);
    }
    expect((await read('bonds-too-close.json')).items.at(-1).ytm).toEqual(none);
  });

  it('decision 0019: the details fixtures cover each price basis case and a consistent price', async () => {
    const read = async (file) => JSON.parse(await readFile(join(FIXTURES, file), 'utf8'));
    const detailFiles = (await readdir(FIXTURES)).filter((file) => file.startsWith('bond-detail'));
    const bodies = await Promise.all(detailFiles.map(read));
    const records = bodies.map((body) => body.yieldToMaturity);
    expect(
      new Set(records.map((record) => `${record.priceBasis}/${record.priceBasisSource}`)),
    ).toEqual(
      new Set(['CLEAN/SOURCE', 'DIRTY/SOURCE', 'DIRTY/INFERRED', 'ACCRETED/INFERRED', 'null/null']),
    );
    for (const { bond, yieldToMaturity: record } of bodies) {
      if (record.priceBasis === 'DIRTY' || record.priceBasis === 'ACCRETED') {
        expect(record.dirtyPrice).toBe(bond.lastTrade.closePrice);
        expect(record.cleanPrice + record.accruedInterest).toBe(record.dirtyPrice);
      }
    }
  });

  it.each([
    [
      'bond-detail.json',
      (body) => delete body.yieldToMaturity.priceBasis,
      "/yieldToMaturity must have required property 'priceBasis'",
    ],
    [
      'bond-detail.json',
      (body) => delete body.yieldToMaturity.priceBasisSource,
      "/yieldToMaturity must have required property 'priceBasisSource'",
    ],
    [
      'bond-detail.json',
      (body) => (body.yieldToMaturity.priceBasis = 'UNKNOWN_BASIS'),
      '/yieldToMaturity/priceBasis must match exactly one schema in oneOf',
    ],
  ])('decision 0019: rejects %s without a 1.10.0 property', async (name, change, message) => {
    const problems = checkFixtures(COPY, await fixturesWith({ name, change }));
    expect(problems.some((problem) => problem.startsWith(name) && problem.includes(message))).toBe(
      true,
    );
  });

  it.each([
    [
      'bonds-page-1.json',
      (body) => delete body.items[0].ytm,
      "/items/0 must have required property 'ytm'",
    ],
    [
      'groups-page-1.json',
      (body) => delete body.groups[2].bond.ytm,
      "/groups/2/bond must have required property 'ytm'",
    ],
    [
      'bond-detail.json',
      (body) => delete body.yieldToMaturity,
      "/ must have required property 'yieldToMaturity'",
    ],
    [
      'bond-detail.json',
      (body) => delete body.yieldToMaturity.xirr.reason,
      "/yieldToMaturity/xirr must have required property 'reason'",
    ],
    [
      'bond-detail.json',
      (body) => (body.yieldToMaturity.xirr.reason = 'UNKNOWN_REASON'),
      '/yieldToMaturity/xirr/reason must match exactly one schema in oneOf',
    ],
  ])('decision 0017: rejects %s without a 1.8.0 property', async (name, change, message) => {
    const problems = checkFixtures(COPY, await fixturesWith({ name, change }));
    expect(problems.some((problem) => problem.startsWith(name) && problem.includes(message))).toBe(
      true,
    );
  });

  it.each([
    ['bonds-page-1.json', (body) => delete body.stale, "/ must have required property 'stale'"],
    [
      'facets.json',
      (body) => delete body.latestTradeAgeDays,
      "/ must have required property 'latestTradeAgeDays'",
    ],
    [
      'bond-detail.json',
      (body) => delete body.outstandingFaceValue,
      "/ must have required property 'outstandingFaceValue'",
    ],
    [
      'bond-detail.json',
      (body) => delete body.cashFlows.youGetBack,
      "/cashFlows must have required property 'youGetBack'",
    ],
    [
      'volumes.json',
      (body) => delete body.statistics,
      "/ must have required property 'statistics'",
    ],
  ])('decision 0012: rejects %s without a 1.5.0 property', async (name, change, message) => {
    const problems = checkFixtures(COPY, await fixturesWith({ name, change }));
    expect(problems.some((problem) => problem.startsWith(name) && problem.endsWith(message))).toBe(
      true,
    );
  });

  it('decision 0045: rejects a volumes fixture without a chart', async () => {
    const change = (body) => delete body.chart;
    const problems = checkFixtures(COPY, await fixturesWith({ name: 'volumes.json', change }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^volumes\.json.*must have required property 'chart'$/);
  });

  it('decision 0045: the volumes fixtures carry a chart that agrees with their bars, null for monthly bars only', async () => {
    const files = (await readdir(FIXTURES)).filter((file) => file.startsWith('volumes'));
    for (const file of files) {
      const { bars, bucket, chart, totalUnits } = JSON.parse(
        await readFile(join(FIXTURES, file), 'utf8'),
      );
      expect(chart === null, file).toBe(bucket !== 'DAY');
      if (chart === null) {
        continue;
      }
      expect(
        chart.days.map((day) => [day.date, day.units]),
        file,
      ).toEqual(bars.map((bar) => [bar.firstDay, bar.units]));
      expect(chart.tiles.bondsTraded.total, file).toBe(totalUnits);
      const shown = (pane) => pane?.segments.flatMap(({ points }) => points.map((p) => p.xPercent));
      const placed = (days) => (days.length === 0 ? undefined : days.map((day) => day.xPercent));
      expect(shown(chart.price), file).toEqual(
        placed(chart.days.filter((day) => day.closePrice !== null)),
      );
      expect(shown(chart.yield), file).toEqual(
        placed(chart.days.filter((day) => typeof day.ytm?.percent === 'number')),
      );
      for (const figure of [chart.tiles.ytm, ...chart.days.map((day) => day.ytm)]) {
        expect(figure === null || (figure.percent === null) === (figure.reason !== null)).toBe(
          true,
        );
      }
    }
  });

  it('decision 0045: the volumes fixtures cover the chart cases the trading chart draws', async () => {
    const read = async (name) =>
      JSON.parse(await readFile(join(FIXTURES, `volumes${name}.json`), 'utf8')).chart;
    const traded = (chart) => chart.days.filter((day) => day.traded);

    const threeMonths = await read('');
    expect(threeMonths.yield.segments.some(({ dot }) => dot)).toBe(true);
    expect(traded(threeMonths).some((day) => day.ytm.reason !== null)).toBe(true);
    expect(traded(threeMonths).some((day) => day.closePrice === null)).toBe(true);
    expect(
      traded(threeMonths).some((day) => day.numberOfTrades === null && day.turnover === null),
    ).toBe(true);
    expect(threeMonths.days.some((day) => day.aboveCap)).toBe(true);

    const everyDay = await read('-every-day');
    expect(traded(everyDay)).toHaveLength(66);
    expect(everyDay.price.segments).toHaveLength(1);
    const ranked = everyDay.days.flatMap((day, index) => (day.topRank === null ? [] : [index]));
    expect(ranked).toEqual([40, 41, 42]);

    expect((await read('-hidden-yield')).tiles).toMatchObject({
      lastPrice: { value: 998.25 },
      ytm: { percent: null, reason: 'OUT_OF_RANGE', changeBps: null },
    });
    expect(await read('-no-close')).toMatchObject({
      hasTrade: true,
      tiles: { lastPrice: null, ytm: { reason: 'NO_PRICE' } },
      price: null,
      yield: null,
    });
    expect(await read('-not-traded')).toMatchObject({
      hasTrade: false,
      tiles: { bondsTraded: { typical: null }, daysTraded: { lastTradedDay: null }, ytm: null },
      volume: { cap: null, typical: null },
      price: null,
    });
    expect((await read('-size-filter')).sizeFilter).toEqual({ inRange: 18, tradedDays: 37 });

    const issuer = await read('-issuer-3m');
    expect(traded(issuer).length).toBeGreaterThan(0);
    expect(issuer.tiles).toMatchObject({ lastPrice: null, ytm: null });
    expect(issuer.days.every((day) => day.ytm === null && day.turnover === null)).toBe(true);

    expect((await read('-6m')).days).toHaveLength(132);
    const highPrice = await read('-6m-high-price');
    expect(highPrice.days).toHaveLength(132);
    expect(highPrice.tiles.lastPrice.value).toBe(1012345.67);
    expect(highPrice).toMatchObject({ priceBasis: 'DIRTY', priceBasisSource: 'INFERRED' });

    // A Monday right after a labelled Friday has no phone label; the last trade has no close
    const thin = await read('-friday-monday');
    const on = (date) => thin.days.find((day) => day.date === date);
    expect(on('2026-09-04')).toMatchObject({ traded: true, phoneLabel: true });
    expect(on('2026-09-07')).toMatchObject({ traded: true, phoneLabel: false });
    expect(thin.tiles.lastPrice.date).toBe('2026-11-16');
    expect(thin.tiles.daysTraded.lastTradedDay).toBe('2026-11-18');
  });

  it('decision 0018: the position fixtures cover first, middle and not in the list', async () => {
    const read = async (file) => JSON.parse(await readFile(join(FIXTURES, file), 'utf8'));
    const [first, middle, out] = await Promise.all(
      ['position-first.json', 'position-middle.json', 'position-not-in-list.json'].map(read),
    );
    expect([first.position, first.previous]).toEqual([1, null]);
    expect(middle.previous).not.toBeNull();
    expect(middle.next).not.toBeNull();
    expect([out.position, out.previous, out.next]).toEqual([null, null, null]);
  });

  it.each([
    [
      'bonds-page-1.json',
      (body) => delete body.items[0].industry,
      "/items/0 must have required property 'industry'",
    ],
    [
      'bond-detail-page-data.json',
      (body) => delete body.redemption.callOption.firstDate,
      '/redemption/callOption must match exactly one schema in oneOf',
    ],
    [
      'bond-detail-no-page-data.json',
      (body) => delete body.names,
      "/ must have required property 'names'",
    ],
    ['facets.json', (body) => delete body.industries, "/ must have required property 'industries'"],
    ['position-middle.json', (body) => delete body.total, "/ must have required property 'total'"],
  ])('decision 0018: rejects %s without a 1.9.0 property', async (name, change, message) => {
    const problems = checkFixtures(COPY, await fixturesWith({ name, change }));
    expect(problems.some((problem) => problem.startsWith(name) && problem.includes(message))).toBe(
      true,
    );
  });

  it('rejects a fixture whose name maps to no operation', async () => {
    const dir = await fixturesWith({ extra: { 'problem-500.json': { type: 'about:blank' } } });
    expect(checkFixtures(COPY, dir)).toEqual([
      'problem-500.json: no operation for this name; add its prefix to FIXTURE_OPERATIONS',
    ]);
  });

  it('stays strict: a stray key in a response schema, as an unquoted comma in YAML makes, is an error', async () => {
    const quoted = "description: 'Matching bonds rated AAA, AA or A.'";
    const copy = await readFile(COPY, 'utf8');
    expect(copy).toContain(quoted);
    const stray = join(root, 'stray-key.yaml');
    await writeFile(stray, copy.replace(quoted, 'description: Matching bonds rated AAA, AA or A.'));
    expect(() => checkFixtures(stray, FIXTURES)).toThrow(
      'strict mode: unknown keyword: "AA or A."',
    );
  });

  it('rejects an entry that is not a lowercase .json file instead of skipping it', async () => {
    const dir = await fixturesWith({ extra: { 'bonds-upper.JSON': {}, 'notes.txt': 'x' } });
    await mkdir(join(dir, 'nested.json'));
    expect(checkFixtures(COPY, dir)).toEqual([
      `bonds-upper.JSON: not a lowercase .json file; rename it or move it out of ${dir}`,
      `nested.json: not a lowercase .json file; rename it or move it out of ${dir}`,
      `notes.txt: not a lowercase .json file; rename it or move it out of ${dir}`,
    ]);
  });

  it('reports "no schema" when Ajv cannot resolve the response schema the copy points to', async () => {
    // The response $ref names the literal key `Bonds~1Page`, but as a JSON pointer it means
    // `Bonds/Page`, which the document lacks, so Ajv's getSchema returns undefined.
    const openapiFile = join(root, 'unresolved.yaml');
    await writeFile(
      openapiFile,
      [
        'paths:',
        '  /v1/screener/bonds:',
        '    get:',
        '      operationId: listScreenerBonds',
        "      responses: { '200': { $ref: '#/components/responses/Bonds~1Page' } }",
        'components:',
        '  responses:',
        '    Bonds~1Page: { content: { application/json: { schema: { type: object } } } }',
      ].join('\n'),
    );
    const dir = await fixturesWith();
    const bonds = (await readdir(dir)).filter((name) => /^(bonds|groups?)-/.test(name));
    for (const name of await readdir(dir)) {
      if (!bonds.includes(name)) {
        await rm(join(dir, name));
      }
    }
    expect(checkFixtures(openapiFile, dir)).toEqual(
      bonds.sort().map((name) => `${name} (listScreenerBonds 200): / no schema`),
    );
  });

  it('throws when a response schema refers to a schema the copy lacks', async () => {
    const openapiFile = join(root, 'missing-ref.yaml');
    const copy = await readFile(COPY, 'utf8');
    await writeFile(
      openapiFile,
      copy.replace(
        "$ref: '#/components/schemas/ScreenerFacets'",
        "$ref: '#/components/schemas/Gone'",
      ),
    );
    expect(() => checkFixtures(openapiFile, FIXTURES)).toThrow("can't resolve reference");
  });

  it('rejects an empty fixtures directory', async () => {
    const dir = join(root, 'empty');
    await mkdir(dir);
    expect(checkFixtures(COPY, dir)).toEqual([`${dir} has no fixtures to validate`]);
  });
});

describe('schedule repair fixtures (decision 0021)', () => {
  it('cover a repaired bond with an added and a corrected payment, and a mismatched bond', async () => {
    const read = async (name) => JSON.parse(await readFile(join(FIXTURES, name), 'utf8'));
    const statuses = (await read('bonds-schedule.json')).items.map((b) => b.scheduleNote.status);
    expect(statuses).toEqual(['REPAIRED', 'MISMATCH']);
    const repaired = await read('bond-detail-repaired.json');
    expect(repaired.cashFlows.payments.map((p) => p.repair.type)).toEqual(['ADDED', 'CORRECTED']);
    const mismatch = await read('bond-detail-mismatch.json');
    expect(mismatch.yieldToMaturity.reason).toBe('SCHEDULE_DIFFERS_FROM_TERMS');
  });
});

describe('responsePointer', () => {
  const document = parse(
    [
      'paths:',
      '  /a/b:',
      '    get:',
      '      operationId: getAB',
      '      responses:',
      "        '200': { content: { application/json: { schema: { type: object } } } }",
      "        '500': { $ref: '#/components/responses/Failure' }",
      "        '204': { description: none }",
      'components:',
      '  responses:',
      '    Failure: { content: { application/problem+json: { schema: { type: object } } } }',
    ].join('\n'),
  );

  it('points at an inline JSON body schema, escaping the path', () => {
    expect(responsePointer(document, 'getAB', '200')).toBe(
      '#/paths/~1a~1b/get/responses/200/content/application~1json/schema',
    );
  });

  it('follows a $ref to a shared response and accepts problem+json', () => {
    expect(responsePointer(document, 'getAB', '500')).toBe(
      '#/components/responses/Failure/content/application~1problem+json/schema',
    );
  });

  it('throws for a status without a JSON body, an unknown status and an unknown operation', () => {
    expect(() => responsePointer(document, 'getAB', '204')).toThrow(
      'getAB has no JSON body for status 204',
    );
    expect(() => responsePointer(document, 'getAB', '404')).toThrow(
      'getAB has no JSON body for status 404',
    );
    expect(() => responsePointer(document, 'getCD', '200')).toThrow(
      'the copy has no operation getCD',
    );
  });
});

describe('check_fixtures.mjs', () => {
  it('exits 0 on the committed fixtures', async () => {
    const { stdout } = await run('node', [SCRIPT], { cwd: ROOT });
    expect(stdout).toContain('Every fixture in tests/e2e/fixtures matches');
  });

  it('exits 1 and lists the problems when a fixture drifts', async () => {
    const dir = await fixturesWith({
      name: 'bonds-empty.json',
      change: (body) => {
        delete body.nextToken;
      },
    });
    const failure = await run('node', [SCRIPT, COPY, dir]).catch((error) => error);
    expect(failure.code).toBe(1);
    expect(failure.stderr).toContain(
      "bonds-empty.json (listScreenerBonds 200): / must have required property 'nextToken'",
    );
  });
});
