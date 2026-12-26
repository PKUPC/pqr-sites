// The height is logarithmic so that rare letters are still visible next to long runs.
function peak(frequency, max, bars) {
  const height = 5 + (16 * Math.log2(frequency + 1)) / Math.log2(max + 1);
  let path = '';
  for (let i = 0; i < bars; i++) {
    const x = (i + 0.5) / bars;
    const h = 1 + Math.round(height * Math.sin(Math.PI * x) ** 2.8);
    path += `M${i + 0.5} ${-h}V${h}`;
  }
  return path;
}

function prepareSpectrum({ id, question, symbols = '', spectrum }) {
  // The question determines the counts. The author determines the order within each band.
  const remaining = new Map();
  for (const ch of question) {
    if (!/[\s\p{P}]/u.test(ch) || symbols.includes(ch)) {
      remaining.set(ch, (remaining.get(ch) ?? 0) + 1);
    }
  }
  const total = remaining.size;
  if (!total || !spectrum?.length) throw new Error(`Missing spectrum in station ${id}`);
  const max = spectrum[0].frequency;
  const bars = Math.max(5, Math.floor(65 / total) * 2 + 1);
  let previous = Infinity;
  const bands = spectrum.map(({ frequency, chars }) => {
    const offset = total - remaining.size;
    const letters = typeof chars === 'string' && chars.match(/\S/gu);
    if (!letters || !Number.isSafeInteger(frequency) || frequency < 1 || frequency >= previous)
      throw new Error(`Invalid band order in station ${id}`);
    previous = frequency;
    const runs = letters.map((ch) => {
      if (remaining.get(ch) !== frequency)
        throw new Error(`Invalid frequency for ${ch} in station ${id}`);
      remaining.delete(ch);
      return ch.repeat(frequency);
    });
    return {
      frequency,
      offset,
      runs,
      indent: String(max).length - String(frequency).length,
      wave: peak(frequency, max, bars),
    };
  });
  if (remaining.size) throw new Error(`Incomplete spectrum in station ${id}`);
  const dense =
    bands.length >= 5 ||
    total >= 30 ||
    bands.some(({ runs, frequency }) => runs.length * frequency >= 40);
  return { total, bars, bands, density: dense ? 'dense' : total < 16 ? 'short' : 'regular' };
}

function prepareLetter(question) {
  const board = question.match(/^(?:[1-9]{9}\n){9}/)?.[0];
  // Keep the last newline with the prompt, outside the nine-row board.
  if (board)
    return { format: 'grid', parts: [board.slice(0, -1), question.slice(board.length - 1)] };

  const power = question.match(/^10{100}(?!\d)/)?.[0];
  if (power) return { format: 'number', parts: [power, question.slice(power.length)] };

  if (!/^“[^”]+”，?“/u.test(question)) return { format: 'text', parts: [question] };
  const parts = question.split(/(?<=”，)|(?<=”)(?!，)/u);
  const mirror = Array.from(question.matchAll(/“([^”]+)”/gu)).every(
    ([, line]) => line === Array.from(line).reverse().join(''),
  );
  return { format: 'quotes', parts, mirror };
}

export function transform(puzzles) {
  const numbers = { main: 0, dlc: 0 };
  return puzzles.map((puzzle) => {
    const { id, author, difficulty, dlc, question, explanation, answers, aliases = [] } = puzzle;
    return {
      id,
      number: ++numbers[dlc ? 'dlc' : 'main'],
      author,
      difficulty,
      dlc,
      explanation,
      answers: [answers].flat(),
      aliases,
      spectrum: prepareSpectrum(puzzle),
      letter: prepareLetter(question),
    };
  });
}
