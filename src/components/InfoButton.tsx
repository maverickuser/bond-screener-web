// Info button for a fixed topic (LLD 4.2 "Keyboard and semantics", AC-17).
import { EXPLANATIONS, type TopicId } from '../domain/explanations';
import { InfoMark } from './InfoMark';

/** InfoButtonProps name the topic the button explains. */
export interface InfoButtonProps {
  readonly topic: TopicId;
  /**
   * text replaces the topic's text and drops its example: the bond page's YTM figure gives the long
   * text of the reason there is no yield (decision 0017). The title stays the topic's.
   */
  readonly text?: string | null;
}

/** InfoButton renders the InfoMark of a topic: "About <title>", with its text and worked example. */
export function InfoButton({ topic, text = null }: InfoButtonProps) {
  const explanation = EXPLANATIONS[topic];
  return (
    <InfoMark
      label={`About ${explanation.title}`}
      title={explanation.title}
      text={text ?? explanation.text}
      example={text === null ? explanation.example : null}
    />
  );
}
