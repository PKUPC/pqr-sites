import type { CSSProperties, MouseEventHandler } from 'react';
import { authors } from '../data';
import type { RadioReport } from '../reception';
import type { StationSelection } from '../useStationNavigation';
import type { Placement } from '../useRadioView';
import { Icon } from './Icon';
import { SolvedCount } from './Instrument';

const placements = [
  { id: 'side', label: '侧排', position: '右侧' },
  { id: 'bottom', label: '底排', position: '底部' },
] as const;

interface PresetDeckProps {
  banks: RadioReport['banks'];
  selection: StationSelection;
  placement: Placement;
  placeKeys: (placement: Placement) => void;
  positionMeter?: boolean;
  replay?: MouseEventHandler<HTMLButtonElement>;
}

export function PresetDeck({
  banks,
  selection,
  placement,
  placeKeys,
  positionMeter,
  replay,
}: PresetDeckProps) {
  const { author, onlyUnsolved, hasUnsolved, currentChannel, visible, changeFilter, onPick } =
    selection;
  return (
    <section className="preset-deck" aria-labelledby="channel-title">
      <div className="channel-heading row">
        <h2 className="row" id="channel-title">
          选台
        </h2>
        <div className="placement" role="group" aria-label="选台键位置">
          {placements.map(({ id, label, position }) => (
            <button
              key={id}
              className="row"
              aria-pressed={placement === id}
              aria-label={`${label}，选台键放${position}`}
              onClick={() => placeKeys(id)}
            >
              <Icon name={id} size={16} />
              {label}
            </button>
          ))}
        </div>
        {replay && (
          <button className="replay" onClick={replay}>
            回看通关
          </button>
        )}
        <div className="channel-tools">
          <button
            className="unanswered row"
            aria-pressed={onlyUnsolved}
            disabled={!hasUnsolved}
            title={hasUnsolved ? '换台时跳过已解题' : '已解完当前范围的题目'}
            onClick={() => changeFilter(author, !onlyUnsolved)}
          >
            只看未解
          </button>
          <label className="filter row">
            <select
              aria-label="按作者选台"
              id="author-filter"
              value={author}
              onChange={(event) => changeFilter(event.currentTarget.value, onlyUnsolved)}
            >
              <option value="">全部作者</option>
              {authors.map((author) => (
                <option key={author}>{author}</option>
              ))}
            </select>
            <span aria-hidden="true">{author || '全部作者'}</span>
            <Icon name="down" />
          </label>
        </div>
      </div>
      {banks.map(({ name, stations: items, solved: count }) => {
        const total = items.length;
        const station = currentChannel.puzzle.bank === name ? currentChannel.puzzle.number : 0;
        const meter = positionMeter ? station : undefined;
        return (
          <div className="preset-row row" key={name} data-active={station > 0 || undefined}>
            <div
              className="bank-meter"
              data-complete={(meter === undefined && count === total) || undefined}
              title={positionMeter ? undefined : `${name}已解 ${count} / ${total} 题`}
            >
              <b className="row">{name}</b>
              <progress
                aria-label={name + (positionMeter ? '来信预览' : '解题进度')}
                value={meter ?? count}
                max={total}
                style={{ '--stations': total } as CSSProperties}
              />
              <span className="bank-count">
                <SolvedCount solved={count} total={total} station={meter} />
              </span>
              {replay && count === total && (
                <button
                  className="bank-replay"
                  title="查看通关界面"
                  aria-label={`从${name}进度查看通关界面`}
                  onClick={replay}
                />
              )}
            </div>
            <div className="keys">
              {items.map(({ puzzle, solved }) => {
                const { label } = puzzle;
                const lit = solved && !positionMeter;
                return !visible(puzzle.id) ? (
                  <span key={puzzle.id} className="key-slot" aria-hidden="true">
                    {label}
                  </span>
                ) : (
                  <button
                    key={puzzle.id}
                    aria-label={`${name}第 ${label} 题${lit ? '，已解' : ''}`}
                    aria-current={puzzle.id === currentChannel.puzzle.id ? 'true' : undefined}
                    data-solved={lit || undefined}
                    title={puzzle.author}
                    onClick={() => onPick(puzzle.id)}
                  >
                    {label}
                    {lit && <Icon name="check" size={10} />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
