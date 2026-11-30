import { Fragment, type ReactNode } from 'react';
import { NumberText } from './Multiples';
import type { NumberPart } from './Multiples/numberRuns';

export function AuthorNames({
  authors,
  suffix,
}: {
  authors: (string | NumberPart[])[];
  suffix?: ReactNode;
}) {
  if (!authors.length) return suffix;
  return authors.map((author, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      <span className="author-name">
        {typeof author === 'string' ? author : <NumberText parts={author} />}
        {index < authors.length - 1 ? '，' : suffix}
      </span>
    </Fragment>
  ));
}
