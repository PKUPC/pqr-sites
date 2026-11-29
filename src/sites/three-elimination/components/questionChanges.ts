type QuestionPart = { text: string; visibleIn: 'both' | 'masked' | 'original' };

export function questionChanges(masked: string, original: string): QuestionPart[] {
  if (masked === original) return [{ text: masked, visibleIn: 'both' }];

  const before = Array.from(masked);
  const after = Array.from(original);
  // Match the shared characters in order so the restored text opens gaps in place.
  const shared = Array.from({ length: before.length + 1 }, () => new Uint16Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      shared[i][j] =
        before[i] === after[j]
          ? 1 + shared[i + 1][j + 1]
          : Math.max(shared[i + 1][j], shared[i][j + 1]);
    }
  }

  const parts: QuestionPart[] = [];
  function append(text: string, visibleIn: QuestionPart['visibleIn']) {
    const previous = parts.at(-1);
    if (previous?.visibleIn === visibleIn) previous.text += text;
    else parts.push({ text, visibleIn });
  }

  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && before[i] === after[j]) {
      append(before[i++], 'both');
      j++;
    } else if (j === after.length || (i < before.length && shared[i + 1][j] > shared[i][j + 1])) {
      append(before[i++], 'masked');
    } else {
      append(after[j++], 'original');
    }
  }
  return parts;
}
