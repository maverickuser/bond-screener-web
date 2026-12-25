// Info button for a fixed topic (LLD 4.2 "Keyboard and semantics", AC-17).
import { EXPLANATIONS, type TopicId } from '../domain/explanations';
import { InfoMark } from './InfoMark';

/** InfoButtonProps name the topic the button explains. */
export interface InfoButtonProps {
  readonly topic: TopicId;
}

/** InfoButton renders the InfoMark of a topic: "About <title>", with its text and worked example. */
export function InfoButton({ topic }: InfoButtonProps) {
  const explanation = EXPLANATIONS[topic];
  return (
    <InfoMark
      label={`About ${explanation.title}`}
      title={explanation.title}
      text={explanation.text}
      example={explanation.example}
    />
  );
}
