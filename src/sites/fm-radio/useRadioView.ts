import { useLayoutEffect, useState } from 'react';
import type { ProgressOptions } from '../../hooks/useProgress';
import { mainIds, stationIds } from './data';
import type { ScreenSample } from './types';

export type Placement = 'side' | 'bottom';
export type CompletionMode = 'auto' | 'manual' | 'off';

interface Mode {
  name?: string;
  progress: ProgressOptions;
  completion: CompletionMode;
  sample?: ScreenSample;
  positionMeter?: boolean;
}

function viewFor(params: URLSearchParams): Mode {
  const mode = params.get('preview');
  const stage = params.get('stage');
  if (mode === 'screen') {
    const sample = stage === 'decode' || stage === 'letter' ? stage : 'open';
    return {
      name: '屏幕预览',
      progress: { mode: 'practice', initialSolvedIds: [] },
      completion: 'off',
      sample,
    };
  }

  const full = { mode: 'readonly', initialSolvedIds: stationIds } as const;
  if (import.meta.env.DEV && mode === 'letter') {
    return { name: '来信预览', progress: full, completion: 'off', positionMeter: true };
  }
  if (mode === 'presets' || mode === 'completion') {
    const main = stage === 'main';
    return {
      name: mode === 'presets' ? '选台区预览' : main ? '正篇通关预览' : '通关效果预览',
      progress: main ? { mode: 'practice', initialSolvedIds: mainIds } : full,
      completion: mode === 'presets' ? 'manual' : 'auto',
    };
  }

  return { progress: { mode: 'saved' }, completion: 'auto' };
}

export function readRadioView(params: URLSearchParams) {
  const view = viewFor(params);
  const initialPlacement: Placement = params.get('layout') === 'bottom' ? 'bottom' : 'side';
  return { ...view, initialPlacement, preview: view.progress.mode !== 'saved' };
}

export type RadioView = ReturnType<typeof readRadioView>;

export function useRadioView() {
  const [view] = useState(() => readRadioView(new URLSearchParams(location.search)));
  const [placement, placeKeys] = useState(view.initialPlacement);

  useLayoutEffect(() => {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    if (view.sample) url.searchParams.set('stage', view.sample);
    if (placement === 'bottom') url.searchParams.set('layout', placement);
    else if (url.searchParams.get('layout') === 'bottom') url.searchParams.delete('layout');
    if (url.href !== location.href) history.replaceState(null, '', url);
  }, [view, placement]);

  return { view, placement, placeKeys };
}
