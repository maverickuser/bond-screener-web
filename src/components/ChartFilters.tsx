// The chart's own dates and volume range (decision 0016). The reader types them and presses Apply;
// the API picks the days, marks each bar and counts those in range. Nothing about the bars is
// compared here: only the reader's own two entries are checked against each other.
import { useId, useState, type FormEvent } from 'react';
import type { ChartQuery } from '../domain/chartQuery';

/** ORDER_HINT explains a pair typed the wrong way round. */
export const ORDER_HINT = 'The first value of each pair must not be after the second.';

/** UNREADABLE_HINT explains an entry the browser cannot read. */
export const UNREADABLE_HINT = 'Finish or clear each date and number.';

/** Entry is one labelled box of the form. */
function Entry({
  label,
  type,
  value,
  onChange,
}: {
  readonly label: string;
  readonly type: 'date' | 'number';
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <span className="chart-entry">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        {...(type === 'number'
          ? { min: '0', step: '1', inputMode: 'numeric' as const }
          : { max: '9999-12-31' })}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </span>
  );
}

/** WHOLE_UNITS is a number of bonds the API accepts, or nothing. */
const WHOLE_UNITS = /^(|0|[1-9][0-9]{0,11})$/;

/** ChartFilters renders the two dates and the two numbers of bonds, with Apply and Clear. */
export function ChartFilters({
  query,
  onChange,
}: {
  readonly query: ChartQuery;
  readonly onChange: (query: ChartQuery) => void;
}) {
  const { from: sentFrom = '', to: sentTo = '' } = query;
  const [draft, setDraft] = useState({
    from: sentFrom,
    to: sentTo,
    minUnits: query.minUnits ?? '',
    maxUnits: query.maxUnits ?? '',
  });
  const [problem, setProblem] = useState<string | null>(null);
  const chosen = `${query.period} ${sentFrom} ${sentTo}`;
  const [sent, setSent] = useState(chosen);
  // A period chosen above replaces the dates: the boxes follow what was sent
  if (sent !== chosen) {
    setSent(chosen);
    setDraft({ ...draft, from: sentFrom, to: sentTo });
    setProblem(null);
  }
  const set = (name: keyof typeof draft) => (value: string) => {
    setDraft({ ...draft, [name]: value });
  };

  /** apply sends the entries as typed once each pair is in order. */
  function apply(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const { from, to, minUnits, maxUnits } = draft;
    // A half-typed date or number reads as '' while the box still shows it
    const unreadable = [...event.currentTarget.querySelectorAll('input')].some(
      (input) => input.validity.badInput || input.validity.rangeOverflow,
    );
    if (unreadable) {
      setProblem(UNREADABLE_HINT);
    } else if (!WHOLE_UNITS.test(minUnits) || !WHOLE_UNITS.test(maxUnits)) {
      setProblem('Enter whole numbers of bonds.');
    } else if (
      (from !== '' && to !== '' && from > to) ||
      (minUnits !== '' && maxUnits !== '' && Number(minUnits) > Number(maxUnits))
    ) {
      setProblem(ORDER_HINT);
    } else {
      setProblem(null);
      onChange({ ...query, ...draft });
    }
  }

  return (
    <form className="chart-filters" onSubmit={apply} noValidate>
      <fieldset>
        <legend>Your own dates (instead of a period)</legend>
        <Entry label="From" type="date" value={draft.from} onChange={set('from')} />
        <Entry label="To" type="date" value={draft.to} onChange={set('to')} />
      </fieldset>
      <fieldset>
        <legend>Bonds traded in a day</legend>
        <Entry label="At least" type="number" value={draft.minUnits} onChange={set('minUnits')} />
        <Entry label="At most" type="number" value={draft.maxUnits} onChange={set('maxUnits')} />
      </fieldset>
      <button type="submit">Apply</button>
      <button
        type="button"
        onClick={() => {
          setDraft({ from: '', to: '', minUnits: '', maxUnits: '' });
          setProblem(null);
          onChange({ scope: query.scope, period: query.period, bucket: query.bucket });
        }}
      >
        Clear
      </button>
      {problem !== null && <p role="alert">{problem}</p>}
    </form>
  );
}
