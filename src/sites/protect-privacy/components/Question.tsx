import type { ReactNode } from 'react';
import type { PrivacyPuzzle } from '../types';

const describeMasked = (text: string) => text.replace(/□+/g, '［遮盖］');
const isLatinLetter = (glyph: string) => /[A-Za-z]/u.test(glyph);
// Keep mixed-script handles such as ClashのRPC together.
const isLatinWordGlyph = (glyph: string) =>
  /^[!-~‘’“”\p{Script=Hiragana}\p{Script=Katakana}]$/u.test(glyph);
const isWordEnding = (glyph: string) => /^[，、。；：！？）】》」』]$/u.test(glyph);
const isOpeningPunctuation = (glyph: string) => /^[\p{Ps}\p{Pi}"']/u.test(glyph);
const isClosingPunctuation = (glyph: string) => /^[\p{Pe}\p{Pf}\p{Po}\p{Pd}\p{Pc}]/u.test(glyph);

export function Question({
  puzzle,
  solved,
  showOriginal,
}: {
  puzzle: PrivacyPuzzle;
  solved: boolean;
  showOriginal: boolean;
}) {
  const maskedLabel = describeMasked(puzzle.question);
  const latinWords = isLatinLetter(puzzle.original);
  const Surface = solved ? 'button' : 'div';

  function layer(glyphs: string[], original: boolean) {
    function cell(index: number, latin = false) {
      const masked = puzzle.glyphs[index] === '□';
      const classes = [
        masked ? (original ? 'question-restored' : 'question-blank') : '',
        latin ? 'question-letter' : /^[!-~]$/u.test(puzzle.glyphs[index]) ? 'question-narrow' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return (
        <span key={index} className={classes || undefined} data-slot={index}>
          {latin ? (
            <>
              <span className="question-letter-size">{puzzle.originalGlyphs[index]}</span>
              <span className="question-letter-value">{glyphs[index]}</span>
            </>
          ) : (
            glyphs[index]
          )}
        </span>
      );
    }

    const content: { start: number; end: number; boundary: boolean; nodes: ReactNode[] }[] = [];
    function append(node: ReactNode, start: number, end: number, boundary = false) {
      const previous = content[content.length - 1];
      // The original glyphs define identical punctuation groups for both layers.
      if (
        previous &&
        !previous.boundary &&
        !boundary &&
        (isClosingPunctuation(puzzle.originalGlyphs[start]) ||
          isOpeningPunctuation(puzzle.originalGlyphs[previous.end - 1]))
      ) {
        previous.nodes.push(node);
        previous.end = end;
      } else {
        content.push({ start, end, boundary, nodes: [node] });
      }
    }

    for (let index = 0; index < glyphs.length;) {
      if (glyphs[index] === '\n') {
        append(<br key={index} />, index, index + 1, true);
        index++;
      } else if (latinWords && puzzle.originalGlyphs[index] === ' ') {
        append(' ', index, index + 1, true);
        index++;
      } else if (latinWords && isLatinWordGlyph(puzzle.originalGlyphs[index])) {
        const start = index;
        let hasLatinLetter = false;
        while (index < glyphs.length && isLatinWordGlyph(puzzle.originalGlyphs[index])) {
          hasLatinLetter ||= isLatinLetter(puzzle.originalGlyphs[index]);
          index++;
        }
        if (hasLatinLetter) {
          while (index < glyphs.length && isWordEnding(puzzle.originalGlyphs[index])) index++;
        }
        if (hasLatinLetter) {
          const letters = [];
          for (let slot = start; slot < index; slot++) letters.push(cell(slot, true));
          append(
            <span key={start} className="question-word">
              {letters}
            </span>,
            start,
            index,
          );
        } else {
          for (let slot = start; slot < index; slot++) append(cell(slot), slot, slot + 1);
        }
      } else {
        append(cell(index), index, index + 1, /^\s/u.test(puzzle.originalGlyphs[index]));
        index++;
      }
    }

    return (
      <span
        className={`question-text ${original ? 'question-original' : 'question-encoded'}${latinWords ? ' question-text-latin' : ''}`}
        aria-hidden="true"
      >
        {content.map(({ start, nodes }) =>
          nodes.length === 1 ? (
            nodes[0]
          ) : (
            <span key={`group-${start}`} className="question-group">
              {nodes}
            </span>
          ),
        )}
      </span>
    );
  }

  return (
    <h2 id={`question-${puzzle.id}`} aria-label={solved ? undefined : maskedLabel}>
      <Surface
        type={solved ? 'button' : undefined}
        className={`question-toggle${solved && showOriginal ? ' show-original' : ''}`}
        aria-label={solved ? (showOriginal ? puzzle.original : puzzle.question) : undefined}
        aria-pressed={solved ? showOriginal : undefined}
        aria-describedby={solved ? `question-help-${puzzle.id}` : undefined}
      >
        {layer(puzzle.glyphs, false)}
        {solved && layer(puzzle.originalGlyphs, true)}
      </Surface>
      {solved && (
        <span className="sr-only" id={`question-help-${puzzle.id}`}>
          方框表示被遮盖的字。点按题卡，或按 Enter、空格，在完整原问句和黑块题面之间切换。
        </span>
      )}
    </h2>
  );
}
