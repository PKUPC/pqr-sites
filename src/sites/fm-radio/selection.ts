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
  const currentChannel = matches.find(({ puzzle }) => puzzle.id === current) ?? choices[0];
  const visible = (id: number) => id === currentChannel.puzzle.id || ids.has(id);
  const order = matches.filter(({ puzzle }) => visible(puzzle.id));
  const index = order.indexOf(currentChannel);

  return {
    currentChannel,
    hasUnsolved,
    onlyUnsolved,
    visible,
    firstMatch: ids.has(current) ? current : choices[0].puzzle.id,
    singleMatch: ids.size === 1,
    adjacent: (delta: number) => order[(index + delta + order.length) % order.length].puzzle.id,
  };
}
