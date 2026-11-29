import { useLayoutEffect, useRef } from 'react';
import art from './completionArt.json';

const { first } = art;
const palette: Record<string, string> = art.palette;
const columns = first.rows[0].length / 2;

export function CompletionArtwork({ play }: { play: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    let current = first;
    let request = 0;
    let advance: number;
    let lineHeight: number;
    let baseline: number;
    let width: number;
    let height: number;
    const draw = () => {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      current.rows.forEach((row, index) => {
        const y = Math.round(index * lineHeight + baseline);
        for (let offset = 0; offset < row.length;) {
          const color = row[offset];
          const x = (offset / 2) * advance;
          let text = '';
          do {
            text += row[offset + 1];
            offset += 2;
          } while (row[offset] === color);
          if (color !== ' ') {
            context.fillStyle = palette[color];
            context.fillText(text, x, y);
          }
        }
      });
    };
    const resize = () => {
      const style = getComputedStyle(canvas);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.font = font;
      advance = context.measureText('M').width;
      lineHeight = parseFloat(style.lineHeight);
      width = Math.ceil(columns * advance);
      height = Math.ceil(first.rows.length * lineHeight);
      const metrics = context.measureText('Mg');
      const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
      const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
      baseline = (lineHeight + ascent - descent) / 2;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.scale(canvas.width / width, canvas.height / height);
      context.font = font;
      context.textBaseline = 'alphabetic';
      draw();
    };
    const syncPlayback = () => {
      cancelAnimationFrame(request);
      request = 0;
      if (current !== first) {
        current = first;
        draw();
      }
      if (!play || motion.matches) return;

      void import('./completionArtAnimation.json').then(
        ({ default: rest }) => {
          if (disposed || motion.matches || request) return;
          const frames = [first, ...rest];
          let duration = 0;
          const ends = frames.map((frame) => (duration += frame.duration));
          let startedAt: number | undefined;
          const step = (now: number) => {
            const elapsed = (now - (startedAt ??= now)) % duration;
            const next = frames[ends.findIndex((end) => elapsed < end)];
            if (current !== next) {
              current = next;
              draw();
            }
            request = requestAnimationFrame(step);
          };
          request = requestAnimationFrame(step);
        },
        () => {
          // Keep the first frame if the animation asset cannot load.
        },
      );
    };
    resize();
    syncPlayback();
    void document.fonts.ready.then(() => {
      if (!disposed) resize();
    });
    window.addEventListener('resize', resize);
    motion.addEventListener('change', syncPlayback);
    return () => {
      disposed = true;
      cancelAnimationFrame(request);
      window.removeEventListener('resize', resize);
      motion.removeEventListener('change', syncPlayback);
    };
  }, [play]);
  return <canvas ref={canvasRef} className="completion-ascii" aria-hidden="true" />;
}
