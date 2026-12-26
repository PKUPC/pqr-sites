import type { RadioReport } from './reception';

export const allStations = { author: '', unsolved: false };

// Filtering never renumbers stations. Keep the current key until the listener
// leaves the station, even when the reply has just marked it solved.
export function selectStations(
  channels: RadioReport['channels'],
  current: number,
  filter: typeof allStations,
) {
  const matches = filter.author
    ? channels.filter(({ puzzle }) => puzzle.author === filter.author)
    : channels;
  const remaining = matches.filter((item) => !item.solved);
  const hasUnsolved = remaining.length > 0;
  const onlyUnsolved = filter.unsolved && hasUnsolved;
  const choices = onlyUnsolved ? remaining : matches;
  const ids = new Set(choices.map(({ puzzle }) => puzzle.id));
  const index = matches.findIndex(({ puzzle }) => puzzle.id === current);
  const currentChannel = matches[index] ?? choices[0];
  // Only advance when enabling the filter on a solved station. Wrap within this author.
  const nextUnsolved =
    onlyUnsolved && currentChannel.solved
      ? (matches.find((item, i) => i > index && !item.solved) ?? remaining[0]).puzzle.id
      : undefined;

  return {
    currentChannel,
    hasUnsolved,
    onlyUnsolved,
    visible: (id: number) => id === currentChannel.puzzle.id || ids.has(id),
    firstMatch: ids.has(current) ? current : choices[0].puzzle.id,
    singleMatch: ids.size === 1,
    nextUnsolved,
  };
}
