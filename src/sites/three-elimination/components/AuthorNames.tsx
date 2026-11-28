import { Fragment, type ReactNode } from 'react';

export function AuthorNames({ authors, suffix }: { authors: string[]; suffix?: ReactNode }) {
  if (!authors.length) return suffix;
  return authors.map((author, index) => (
    <Fragment key={author}>
      {index > 0 && <wbr />}
      <span className="author-name">
        {author}
        {index < authors.length - 1 ? '，' : suffix}
      </span>
    </Fragment>
  ));
}
