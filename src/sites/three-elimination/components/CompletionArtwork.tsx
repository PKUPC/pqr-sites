import { useLayoutEffect, useRef } from 'react';
import { completionArt } from './completionArt';

export function CompletionArtwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    let disposed = false;
    const draw = () => {
      const style = getComputedStyle(canvas);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.font = font;
      const rows = completionArt.map((row) =>
        row.map(([text, color]) => ({ text, color, width: context.measureText(text).width })),
      );
      const width = Math.ceil(
        Math.max(...rows.map((row) => row.reduce((sum, span) => sum + span.width, 0))),
      );
      const lineHeight = parseFloat(style.lineHeight);
      const height = Math.ceil(rows.length * lineHeight);
      const metrics = context.measureText('Mg');
      const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
      const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
      const baseline = (lineHeight + ascent - descent) / 2;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.scale(ratio, ratio);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.font = font;
      context.textBaseline = 'alphabetic';
      rows.forEach((row, index) => {
        let x = 0;
        row.forEach(({ text, color, width: advance }) => {
          context.fillStyle = color || style.color;
          context.fillText(text, x, Math.round(index * lineHeight + baseline));
          x += advance;
        });
      });
    };
    draw();
    void document.fonts.ready.then(() => {
      if (!disposed) draw();
    });
    window.addEventListener('resize', draw);
    return () => {
      disposed = true;
      window.removeEventListener('resize', draw);
    };
  }, []);
  return <canvas ref={canvasRef} className="completion-ascii" aria-hidden="true" />;
}
