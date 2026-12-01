const decimalDigits = '[0-9０-９]';
const decimal = `${decimalDigits}+(?:[,，]${decimalDigits}{3}(?!${decimalDigits}))*(?:[.．]${decimalDigits}+)?`;
const hanDigits: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  兩: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};
const hanUnits = '十百千万萬亿億兆京极極';
const hanNumber = `[${Object.keys(hanDigits).join('')}${hanUnits}]+`;
const numberWords = { six: 6, soixante: 60, quinze: 15, dozen: 12 };
const romanDigits: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const romanNumber = /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
const tokens = new RegExp(
  `${decimal}(?:[ \\t]*[+＋][ \\t]*${decimal})*|${hanNumber}|[Ⅰ-Ⅿⅰ-ⅿ]+|\\b(?:${Object.keys(numberWords).join('|')}|[IVXLCDM]+)\\b`,
  'giu',
);

type NumberRun = { start: number; end: number; multiple: boolean };

function arabicMultiple(token: string) {
  let sum = 0;
  for (const term of token.normalize('NFKC').split('+')) {
    const [integer, fraction] = term.trim().replaceAll(',', '').split('.');
    if (fraction && /[1-9]/.test(fraction)) return false;
    for (const digit of integer) sum += Number(digit);
  }
  return sum % 3 === 0;
}

function hanMultiple(token: string) {
  // Powers of ten are 1 modulo 3. Count coefficients, including implied ones in 十 or 一万十.
  let sum = hanUnits.includes(token[0]) ? 1 : 0;
  for (let index = 0; index < token.length; index++) {
    const character = token[index];
    sum += hanDigits[character] ?? 0;
    if (
      index > 0 &&
      '十百千'.includes(character) &&
      '万萬亿億兆京极極'.includes(token[index - 1])
    ) {
      sum++;
    }
  }
  return sum % 3 === 0;
}

function numberRuns(text: string): NumberRun[] {
  const runs: NumberRun[] = [];
  for (const { 0: token, index: start } of text.matchAll(tokens)) {
    const add = (offset: number, length: number, multiple: boolean) => {
      runs.push({ start: start + offset, end: start + offset + length, multiple });
    };
    if (/^[0-9０-９]/.test(token)) {
      add(0, token.length, arabicMultiple(token));
    } else if (token[0] in hanDigits || hanUnits.includes(token[0])) {
      // In 三七二十一 the digits before 二十一 are separate numbers.
      const unit = token.search(/[十百千]/);
      const prefix =
        unit > 1 && [...token.slice(0, unit)].every((character) => character in hanDigits)
          ? unit - 1
          : 0;
      for (let index = 0; index < prefix; index++) {
        add(index, 1, hanDigits[token[index]] % 3 === 0);
      }
      add(prefix, token.length - prefix, hanMultiple(token.slice(prefix)));
    } else {
      const word = token.toLowerCase() as keyof typeof numberWords;
      if (word in numberWords) {
        add(0, token.length, numberWords[word] % 3 === 0);
        continue;
      }
      const roman = token.normalize('NFKC').toUpperCase();
      if (!romanNumber.test(roman)) continue;
      const digits = [...roman].map((letter) => romanDigits[letter]);
      const value = digits.reduce(
        (sum, digit, index) => sum + (digit < digits[index + 1] ? -digit : digit),
        0,
      );
      add(0, token.length, value % 3 === 0);
    }
  }
  return runs;
}

export type NumberPart = string | { number: string } | { multiple: string };

export function prepareNumberText(text: string): NumberPart[] {
  const parts: NumberPart[] = [];
  let offset = 0;
  for (const { start, end, multiple } of numberRuns(text)) {
    if (offset < start) parts.push(text.slice(offset, start));
    const token = text.slice(start, end);
    parts.push(multiple ? { multiple: token } : { number: token });
    offset = end;
  }
  if (offset < text.length) parts.push(text.slice(offset));
  return parts;
}
