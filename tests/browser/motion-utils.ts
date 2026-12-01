import type { Locator } from '@playwright/test';

export async function settleMotion(locator: Locator) {
  return locator.evaluate(async (element) => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    for (;;) {
      const active = element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running' || animation.pending);
      if (!active.length) return performance.now();
      await Promise.allSettled(active.map((animation) => animation.finished));
    }
  });
}
