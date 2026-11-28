import { Fragment } from 'react';
import { numberRuns } from './numberRuns';

export function NumberText({ children: text }: { children: string }) {
  const runs = numberRuns(text);
  if (!runs.length) return text;

  return (
    <>
      {runs.map(({ start, end }, index) => (
        <Fragment key={start}>
          {text.slice(runs[index - 1]?.end ?? 0, start)}
          <span className="number-run">{text.slice(start, end)}</span>
        </Fragment>
      ))}
      {text.slice(runs.at(-1)!.end)}
    </>
  );
}
