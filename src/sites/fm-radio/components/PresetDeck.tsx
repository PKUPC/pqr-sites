import type { CSSProperties, MouseEventHandler } from 'react';
import { authors } from '../data';
import type { RadioReport } from '../reception';
import type { StationMeter } from '../useRadioView';
import type { StationSelection } from '../useStationNavigation';
import { Icon } from './Icon';
import { SolvedCount } from './Instrument';

interface PresetDeckProps {
  banks: RadioReport['banks'];
  selection: StationSelection;
  stationMeter?: StationMeter;
  replay?: MouseEventHandler<HTMLButtonElement>;
}

export function PresetDeck(props: PresetDeckProps) {
  const { banks, selection, replay } = props;
  const { author, onlyUnsolved, hasUnsolved, currentChannel, visible, changeFilter, onPick } =
    selection;
  return (
    <section className="preset-deck" aria-labelledby="channel-title">
      <div className="channel-heading row">
        <h2 className="row" id="channel-title">
          选台
        </h2>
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
            title={hasUnsolved ? '只显示未解的题目' : '已解完当前范围的题目'}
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
            <span aria-hidden="true" data-wide={author.length > 7 || undefined}>
              {author || '全部作者'}
            </span>
            <Icon name="down" />
          </label>
        </div>
      </div>
      {banks.map(({ name, stations: items, solved: count }) => {
        const total = items.length;
        const station = currentChannel.puzzle.bank === name ? currentChannel.puzzle.number : 0;
        const meter = import.meta.env.DEV ? props.stationMeter?.(station, total) : undefined;
        return (
          <div className="preset-row row" key={name} data-active={station > 0 || undefined}>
            <div
              className="bank-meter"
              data-complete={(!meter && count === total) || undefined}
              title={meter ? undefined : `${name}已解 ${count} / ${total} 题`}
            >
              <b className="row">{name}</b>
              <progress
                aria-label={name + (meter?.label ?? '解题进度')}
                value={meter ? station : count}
                max={total}
                style={{ '--stations': total } as CSSProperties}
              />
              <span className="bank-count">
                {meter?.text ?? <SolvedCount solved={count} total={total} />}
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
                const lit = solved && !meter;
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
