import { useLayoutEffect, useState } from 'react';
import { mainIds } from './data';
import type { ScreenSample } from './types';

interface Mode {
  name: string;
  progress: boolean | readonly number[];
  completion: 'auto' | 'manual' | 'off';
  sample?: ScreenSample;
  positionMeter?: boolean;
}

// A preview link sets an initial frame. Only normal play may access saved progress.
function modeFor(params: URLSearchParams): Mode {
  const mode = params.get('preview');
  const stage = params.get('stage');
  if (mode === 'screen') {
    const sample = stage === 'decode' || stage === 'letter' ? stage : 'open';
    return { name: '屏幕预览', progress: [], completion: 'off', sample };
  }
  if (import.meta.env.DEV && mode === 'letter') {
    return { name: '来信预览', progress: true, completion: 'off', positionMeter: true };
  }
  const progress = stage === 'main' ? mainIds : true;
  if (mode === 'presets') return { name: '选台区预览', progress, completion: 'manual' };
  if (mode === 'completion') {
    return {
      name: stage === 'main' ? '正篇通关预览' : '通关效果预览',
      progress,
      completion: 'auto',
    };
  }
  return { name: '', progress: false, completion: 'auto' };
}

export function readRadioView(params: URLSearchParams) {
  const mode = modeFor(params);
  const initialPlacement: 'side' | 'bottom' = params.get('layout') === 'bottom' ? 'bottom' : 'side';
  return { ...mode, initialPlacement, preview: mode.progress !== false };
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
