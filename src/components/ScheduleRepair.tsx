// The marks and labels of a repaired or mismatched payment schedule (decision 0021; LLD 4.2
// "Schedule repair"). The wording is the API's apart from the two tags and the published amount.
import { formatDate } from '../domain/format';
import { publishedInterestText, repairTag, scheduleMarkName } from '../domain/scheduleRepair';
import type { BondView, PaymentView } from '../domain/viewTypes';
import { InfoMark } from './InfoMark';

/** ScheduleMark renders the info mark of the bond's schedule note, or nothing without one. */
export function ScheduleMark({ bond }: { readonly bond: BondView }) {
  const note = bond.scheduleNote;
  if (note === null) {
    return null;
  }
  return (
    <InfoMark
      label={scheduleMarkName(note.title, bond)}
      title={note.title}
      text={note.text}
      placement="panel"
      tone={note.status === 'MISMATCH' ? 'warn' : 'info'}
    />
  );
}

/**
 * RepairLabel renders a repaired payment's tag, its mark with the reason and, under them, the amount
 * NSDL lists. It renders nothing for a payment as published.
 */
export function RepairLabel({ payment }: { readonly payment: PaymentView }) {
  const { repair } = payment;
  if (repair === null) {
    return null;
  }
  const tag = repairTag(repair);
  const published = publishedInterestText(repair);
  return (
    <span className="repair">
      <span className="repair-tag">{tag}</span>{' '}
      <InfoMark
        label={`${tag} payment of ${formatDate(payment.dueDate)}: why`}
        title={tag}
        text={repair.text}
        placement="panel"
      />
      {published !== null && <span className="repair-published">{published}</span>}
    </span>
  );
}
