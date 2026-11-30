export function progressKey(id: string) {
  return `pqr:${id}:progress:v1`;
}

export function completionSeenKey(id: string) {
  return `pqr:${id}:completion-seen:v1`;
}

export function decodeProgress(raw: string | null, validIds: number[]) {
  const solved = new Set<number>();
  const answers: Record<number, string> = {};
  const progress = { solved, answers };
  if (!raw) return progress;
  try {
    const data: unknown = JSON.parse(raw);
    if (
      !data ||
      typeof data !== 'object' ||
      !('version' in data) ||
      data.version !== 1 ||
      !('solved' in data) ||
      !Array.isArray(data.solved)
    )
      return progress;
    const savedAnswers =
      'answers' in data &&
      data.answers &&
      typeof data.answers === 'object' &&
      !Array.isArray(data.answers)
        ? (data.answers as Record<number, unknown>)
        : {};
    const valid = new Set(validIds);
    for (const id of data.solved) {
      if (typeof id !== 'number' || !valid.has(id)) continue;
      solved.add(id);
      const answer = savedAnswers[id];
      if (typeof answer === 'string' && answer.trim()) answers[id] = answer;
    }
  } catch {
    // Malformed storage starts a fresh quiz.
  }
  return progress;
}

export function encodeProgress(solved: Set<number>, answers?: Record<number, string>) {
  return JSON.stringify({ version: 1, solved: [...solved].sort((a, b) => a - b), answers });
}
