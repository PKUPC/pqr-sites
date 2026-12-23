import { useLayoutEffect, useState } from 'react';
import type { ScreenSample } from '../types';

export function useRadioView(params: URLSearchParams) {
  const [placement, placeKeys] = useState<'side' | 'bottom'>(
    params.get('layout') === 'bottom' ? 'bottom' : 'side',
  );
  // A preview link can set the initial frame. From there the radio works normally.
  const mode = params.get('preview');
  const stage = params.get('stage');
  const sample: ScreenSample | undefined =
    mode === 'screen' ? (stage === 'decode' || stage === 'letter' ? stage : 'open') : undefined;

  useLayoutEffect(() => {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    for (const key of ['display', 'compare', 'ui', 'skin']) url.searchParams.delete(key);
    if (sample) url.searchParams.set('stage', sample);
    if (placement === 'bottom') url.searchParams.set('layout', placement);
    else if (url.searchParams.get('layout') === 'bottom') url.searchParams.delete('layout');
    if (url.href !== location.href) history.replaceState(null, '', url);
  }, [sample, placement]);

  const letterPreview = import.meta.env.DEV && mode === 'letter';
  const presetsPreview = mode === 'presets';
  const mainPreview = (mode === 'completion' || presetsPreview) && stage === 'main';
  let previewName: string | undefined;
  if (sample) previewName = '屏幕预览';
  else if (presetsPreview) previewName = '选台区预览';
  else if (letterPreview) previewName = '来信预览';
  else if (mode === 'completion') previewName = mainPreview ? '正篇通关预览' : '通关效果预览';
  return { placement, placeKeys, sample, letterPreview, presetsPreview, mainPreview, previewName };
}
