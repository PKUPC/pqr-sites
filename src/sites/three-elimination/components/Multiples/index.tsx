import { useMemo, type ReactNode } from 'react';
import { prepareNumberText, type NumberPart } from './numberRuns';

export function QuizTitle() {
  return (
    <>
      <span data-multiple="">三</span>消<span lang="en">Quiz</span>
    </>
  );
}

export function NumberText({ parts }: { parts: NumberPart | NumberPart[] }) {
  return (Array.isArray(parts) ? parts : [parts]).map((part, index) =>
    typeof part === 'string' ? (
      part
    ) : (
      <span key={index} className="number-run" data-multiple={'multiple' in part ? '' : undefined}>
        {'multiple' in part ? part.multiple : part.number}
      </span>
    ),
  );
}

export function NumberValue({ value }: { value: number }) {
  return <span data-multiple={value % 3 === 0 ? '' : undefined}>{value}</span>;
}

export function AnswerField({
  value,
  reference,
  referenceParts,
  children,
}: {
  value: string;
  reference: string;
  referenceParts?: NumberPart[];
  children: ReactNode;
}) {
  const parts = useMemo(
    () => (value === reference ? (referenceParts ?? [reference]) : prepareNumberText(value)),
    [value, reference, referenceParts],
  );
  const masked = parts.some((part) => typeof part !== 'string' && 'multiple' in part);
  return (
    <div className="answer-field" data-mask-answer={masked ? '' : undefined}>
      {children}
      {masked && (
        <span className="answer-reading-value" aria-hidden="true">
          <NumberText parts={parts} />
        </span>
      )}
    </div>
  );
}
