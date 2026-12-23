import { Fragment } from 'react';
import type { RadioPuzzle } from '../../types';
import { durations } from '../Channel/useExchange';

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

type LetterProps = { puzzle: RadioPuzzle; printing: boolean; matches?: readonly string[] };
export function Letter({ puzzle, printing, matches }: LetterProps) {
  const { question, explanation } = puzzle;
  const board = question.match(/^(?:[1-9]{9}\n){9}/)?.[0];
  const power = question.match(/^10{100}(?!\d)/)?.[0];
  const quotations = /^“[^”]+”，?“/u.test(question);
  const quotes = Array.from(question.matchAll(/“([^”]+)”/gu), (m) => m[1]);
  const mirror = quotations && quotes.every((line) => line === Array.from(line).reverse().join(''));
  const length = Array.from(question).length;
  const interval = Math.min(24, (durations.printing - 180) / length);
  // Keep the same glyphs, line breaks and note box throughout the transmission.
  function glyphs(text: string, offset = 0, pivot = -1) {
    return Array.from(text, (ch, i) =>
      ch === '\n' ? (
        ch
      ) : (
        <span
          className="glyph"
          data-match={matches?.includes(ch) || undefined}
          data-pivot={i === pivot || undefined}
          key={i}
          style={printing ? { animationDelay: (offset + i) * interval + 'ms' } : undefined}
        >
          {ch}
        </span>
      ),
    );
  }
  // Treat short clauses and titles as a unit, without introducing breaks in the source.
  function sentence() {
    const parts = quotations
      ? question.split(/(?<=”，)|(?<=”)(?!，)/u)
      : question.split(/(?<=[，、。！？》” ])(?![，、。！”？])|(?=[《“]|出自|是哪|第.部|早晨)/u);
    let offset = 0;
    return parts.map((part, index) => {
      const pivot = mirror && part.startsWith('“') ? Array.from(part).indexOf('”') / 2 : -1;
      const chars = glyphs(part, offset, pivot);
      offset += chars.length;
      return quotations || (chars.length <= 13 && !part.includes('\n')) ? (
        <span key={index} className="phrase">
          {chars}
        </span>
      ) : (
        <Fragment key={index}>{chars}</Fragment>
      );
    });
  }

  return (
    <div
      className="letter"
      data-board={Boolean(board) || undefined}
      data-power={Boolean(power) || undefined}
      data-quotes={quotations || undefined}
      data-mirror={mirror || undefined}
      data-long={length > 44 || quotations || undefined}
      data-printing={printing || undefined}
    >
      <div className="letter-field letter-question">
        <span className="field-label">原题</span>
        <div id="original-question" className={printing ? 'original printing' : 'original'}>
          {board ? (
            <>
              <span className="number-grid">{glyphs(board.trimEnd())}</span>
              <span className="board-prompt">
                {'\n'}
                {glyphs(question.slice(board.length), board.length)}
              </span>
            </>
          ) : power ? (
            <>
              <span className="power-digits">
                {glyphs(question[0])}
                {Array.from({ length: 10 }, (_, i) => (
                  <span className="decade" key={i}>
                    {glyphs(question.slice(1 + i * 10, 11 + i * 10), 1 + i * 10)}
                  </span>
                ))}
              </span>
              {glyphs(question.slice(power.length), power.length)}
            </>
          ) : (
            sentence()
          )}
        </div>
      </div>
      <div className="letter-field station-note">
        <span className="field-label">
          <span className="sr-only">电台</span>解读
        </span>
        <p>
          {explanation.split(/(?<=。)(?!$)/u).map((part, i) => (
            <span className="phrase" key={i}>
              {part}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
