import type { RadioPuzzle } from '../../types';
import { letterInterval } from '../../motion';
import { digitGroups } from '../Instrument';

type ReceptionProps = { used: number; total: number; inline?: boolean };
export function Reception({ used, total, inline }: ReceptionProps) {
  const note = used === 0 ? '仅凭频谱' : used === total ? '全部解码' : `提前 ${total - used} 格`;
  return (
    <div className="reception">
      <span className="sr-only">{`首次答对时已看 ${used}/${total}`}</span>
      <strong>
        {note}
        {!inline && used < total && '猜中'}
      </strong>
    </div>
  );
}

type LetterProps = { puzzle: RadioPuzzle; printing: boolean; selected: number | null };
export function Letter({ puzzle, printing, selected }: LetterProps) {
  const {
    letter: { format, parts, length },
    explanation,
  } = puzzle;
  const interval = letterInterval(length);
  // Keep the same glyphs, line breaks and note box throughout the transmission.
  function renderPart(part: (typeof parts)[number], partIndex: number) {
    const glyphs = part.map(({ ch, index, frequency, pivot }) =>
      ch === '\n' ? (
        ch
      ) : (
        <span
          className="glyph"
          data-match={frequency === selected || undefined}
          data-pivot={pivot || undefined}
          key={index}
          style={printing ? { animationDelay: index * interval + 'ms' } : undefined}
        >
          {ch}
        </span>
      ),
    );
    if (format === 'grid')
      return (
        <span key={partIndex} className={partIndex === 0 ? 'number-grid' : 'board-prompt'}>
          {glyphs}
        </span>
      );
    if (format === 'quotes')
      return (
        <span key={partIndex} className="phrase">
          {glyphs}
        </span>
      );
    if (format === 'number' && partIndex === 0) {
      const [first, ...zeros] = glyphs;
      return (
        <span key={partIndex} className="power-digits digit-groups">
          {first}
          {digitGroups(zeros.length, (from, to) => zeros.slice(from, to))}
        </span>
      );
    }
    return glyphs;
  }

  return (
    <div className="letter" data-format={format} data-printing={printing || undefined}>
      <div className="letter-field letter-question">
        <span className="field-label row">原题</span>
        <div id="original-question" className={printing ? 'original printing' : 'original'}>
          {parts.map(renderPart)}
        </div>
      </div>
      {explanation && (
        <div className="letter-field station-note">
          <span className="field-label row">
            <span className="sr-only">电台</span>解读
          </span>
          <p>{explanation}</p>
        </div>
      )}
    </div>
  );
}
