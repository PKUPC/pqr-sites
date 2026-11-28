import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import type { QuizProgress } from '../types';
import { site } from '../site';
import { ScoreSummary } from './ScoreSummary';
import { useAnimatedZoom } from './useAnimatedZoom';
import { canBrowserPrint } from './usePrintLayout';
import printStyles from '../print.css?inline';

interface DocumentPage {
  id: string;
  label: string;
  content: ReactNode;
}

function Icon({
  name,
}: {
  name: 'document' | 'previous' | 'next' | 'minus' | 'plus' | 'print' | 'home';
}) {
  const paths = {
    document: 'M14 2H5a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8l-6-6Zm0 0v6h6',
    previous: 'm15 5-7 7 7 7',
    next: 'm9 5 7 7-7 7',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14',
    print: 'M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7v-7Zm10-3h.01',
    home: 'm3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7',
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
      {name === 'document' && (
        <text
          x="12"
          y="17"
          fill="currentColor"
          stroke="none"
          fontFamily="Arial, sans-serif"
          fontSize="6.5"
          fontWeight="700"
          textAnchor="middle"
        >
          PDF
        </text>
      )}
    </svg>
  );
}

function PageSheet({
  page,
  index,
  width,
  scale,
  total,
  progress,
  printing,
}: {
  page: DocumentPage;
  index: number;
  width: number;
  scale: number;
  total: number;
  progress: QuizProgress;
  printing: boolean;
}) {
  const sheet = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (printing) return;
    const element = sheet.current!;
    const measure = () => {
      if (matchMedia('print').matches) return;
      frame.current!.style.height = `${element.offsetHeight * scale}px`;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width, scale, page.content, printing]);
  const style = {
    '--page-width': `${width}px`,
    '--page-height': `${width * Math.SQRT2}px`,
    '--page-scale': scale,
    width: width * scale,
    height: width * Math.SQRT2 * scale,
  } as CSSProperties;
  return (
    <div ref={frame} className="page-frame" style={style} data-page-number={index + 1}>
      <section
        ref={sheet}
        className={`reader-page${index > 0 ? ' reader-question-page' : ''}`}
        aria-label={`第 ${index + 1} 页：${page.label}`}
      >
        {index > 0 && (
          <header className="running-head">
            <span className="running-title">
              三消<span lang="en">Quiz</span>
            </span>
            <span className="running-counts">
              <ScoreSummary progress={progress} />
            </span>
          </header>
        )}
        {page.content}
        <footer className="page-footer">
          <span className="page-footer-edition">PQR · {String(site.edition).padStart(2, '0')}</span>
          <span className="page-folio" aria-label={`第 ${index + 1} 页，共 ${total} 页`}>
            {index + 1}
          </span>
          <a className="page-footer-site" href="/" aria-label="返回 PQR 存档首页">
            pqr.pkupuzzle.art
          </a>
        </footer>
      </section>
    </div>
  );
}

export function DocumentReader({
  pages,
  documentRef,
  progress,
  printing,
}: {
  pages: DocumentPage[];
  documentRef: RefObject<HTMLElement | null>;
  progress: QuizProgress;
  printing: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [horizontalPadding, setHorizontalPadding] = useState(() =>
    window.innerWidth <= 600 ? 16 : 56,
  );
  const [zoom, setZoom] = useState('fit');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageEntry, setPageEntry] = useState('1');
  const [printSupported, setPrintSupported] = useState(() => canBrowserPrint());
  const zoomAnchor = useRef<{ page: number; offset: number } | null>(null);
  const pageAnimation = useRef<Animation | undefined>(undefined);
  const availableWidth = viewportWidth - horizontalPadding;
  const pageWidth = Math.min(816, Math.max(240, availableWidth));
  const baseScale = viewportWidth > 850 ? 1.5 : 1;
  const fitScale = viewportWidth > 850 ? Math.min(baseScale, availableWidth / pageWidth) : 1;
  const zoomRatio = zoom === 'fit' ? fitScale / baseScale : Number(zoom) / 100;
  const targetScale = baseScale * zoomRatio;
  const scale = useAnimatedZoom(targetScale);
  useEffect(() => () => pageAnimation.current?.cancel(), []);

  useLayoutEffect(() => {
    if (printing) return;
    const element = viewport.current!;
    const measure = () => {
      if (matchMedia('print').matches) return;
      setViewportWidth(element.clientWidth);
      const pageStyle = getComputedStyle(documentRef.current!);
      setHorizontalPadding(parseFloat(pageStyle.paddingLeft) + parseFloat(pageStyle.paddingRight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [printing, documentRef]);

  useEffect(() => {
    if (printing) return;
    const element = viewport.current!;
    let frame = 0;
    const update = () => {
      if (matchMedia('print').matches) return;
      const top = element.getBoundingClientRect().top + Math.min(180, element.clientHeight / 3);
      const sheets = Array.from(element.querySelectorAll<HTMLElement>('.page-frame'));
      let active = 1;
      for (const sheet of sheets) {
        if (sheet.getBoundingClientRect().top > top) break;
        active = Number(sheet.dataset.pageNumber);
      }
      setCurrentPage(Math.min(active, pages.length));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(onScroll);
    observer.observe(documentRef.current!);
    onScroll();
    return () => {
      element.removeEventListener('scroll', onScroll);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [pages.length, documentRef, printing]);

  useEffect(() => setPageEntry(String(currentPage)), [currentPage]);

  useLayoutEffect(() => {
    if (scale === targetScale || zoomAnchor.current) return;
    const view = viewport.current;
    const target = view?.querySelector<HTMLElement>(`[data-page-number="${currentPage}"]`);
    if (!view || !target) return;
    const box = target.getBoundingClientRect();
    zoomAnchor.current = {
      page: currentPage,
      offset: (view.getBoundingClientRect().top - box.top) / box.height,
    };
  }, [currentPage, scale, targetScale]);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const view = viewport.current;
    if (!anchor || !view) return;
    const target = view.querySelector<HTMLElement>(`[data-page-number="${anchor.page}"]`);
    if (target) {
      const box = target.getBoundingClientRect();
      view.scrollTop += box.top + anchor.offset * box.height - view.getBoundingClientRect().top;
    }
    if (scale === targetScale) zoomAnchor.current = null;
  }, [scale, targetScale, zoom]);

  function captureZoomAnchor(page: number) {
    const view = viewport.current;
    const target = view?.querySelector<HTMLElement>(`[data-page-number="${page}"]`);
    if (!view || !target) return null;
    const box = target.getBoundingClientRect();
    return { page, offset: (view.getBoundingClientRect().top - box.top) / box.height };
  }

  function goToPage(value: number) {
    const destination = Number.isFinite(value)
      ? Math.max(1, Math.min(pages.length, Math.round(value)))
      : currentPage;
    const target = viewport.current?.querySelector<HTMLElement>(
      `[data-page-number="${destination}"]`,
    );
    target?.scrollIntoView({ block: 'start', inline: 'nearest' });
    zoomAnchor.current = scale === targetScale ? null : captureZoomAnchor(destination);
    pageAnimation.current?.cancel();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pageAnimation.current = target
        ?.querySelector('.reader-page')
        ?.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    setCurrentPage(destination);
    setPageEntry(String(destination));
  }

  function changeZoom(value: string) {
    zoomAnchor.current = captureZoomAnchor(currentPage);
    setZoom(value);
  }

  function stepZoom(delta: number) {
    const value = zoomRatio * 100;
    const next = delta > 0 ? (Math.floor(value / 25) + 1) * 25 : (Math.ceil(value / 25) - 1) * 25;
    changeZoom(String(Math.max(75, Math.min(150, next))));
  }

  const zoomControls = (
    <div className="zoom-controls">
      <button
        type="button"
        aria-label="缩小"
        title="缩小"
        disabled={zoomRatio <= 0.75}
        onClick={() => stepZoom(-25)}
      >
        <Icon name="minus" />
      </button>
      <label className="sr-only" htmlFor="reader-zoom">
        缩放
      </label>
      <select
        id="reader-zoom"
        value={zoom}
        data-number-multiple={Number(zoom) % 3 === 0 ? '' : undefined}
        onChange={(event) => changeZoom(event.target.value)}
      >
        <option value="fit">适合宽度</option>
        {[75, 100, 125, 150].map((value) => (
          <option key={value} value={value}>
            {value}%
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="放大"
        title="放大"
        disabled={zoomRatio >= 1.5}
        onClick={() => stepZoom(25)}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
  function handlePrint() {
    try {
      window.print();
    } catch {
      setPrintSupported(false);
    }
  }

  const documentActions = (
    <>
      {printSupported && (
        <button type="button" aria-label="打印" title="打印" onClick={handlePrint}>
          <Icon name="print" />
        </button>
      )}
      <a href="/" aria-label="返回 PQR 存档首页" title="返回 PQR 存档首页">
        <Icon name="home" />
      </a>
    </>
  );

  return (
    <div className="document-reader" data-zooming={scale !== targetScale ? '' : undefined}>
      <style media={printing ? 'all' : 'print'}>{printStyles}</style>
      <header className="reader-toolbar" aria-label="文档阅读工具">
        <div className="reader-file">
          <Icon name="document" />
          <span className="reader-file-name" title="PQR05_Three-Elimination.pdf">
            PQR05_Three-Elimination.pdf
          </span>
          <span className="reader-file-short">
            三消<span lang="en">Quiz</span>
          </span>
        </div>
        <div className="reader-controls">
          <div className="page-controls">
            <button
              type="button"
              aria-label="上一页"
              title="上一页"
              disabled={currentPage === 1}
              onClick={() => goToPage(currentPage - 1)}
            >
              <Icon name="previous" />
            </button>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                goToPage(Number(pageEntry));
              }}
            >
              <label className="sr-only" htmlFor="reader-page-number">
                页码
              </label>
              <input
                id="reader-page-number"
                inputMode="numeric"
                value={pageEntry}
                data-number-multiple={pageEntry && Number(pageEntry) % 3 === 0 ? '' : undefined}
                onChange={(event) => setPageEntry(event.target.value)}
                onBlur={() => goToPage(Number(pageEntry))}
              />
              <span className="reader-page-total" aria-label={`共 ${pages.length} 页`}>
                / {pages.length}
              </span>
            </form>
            <button
              type="button"
              aria-label="下一页"
              title="下一页"
              disabled={currentPage === pages.length}
              onClick={() => goToPage(currentPage + 1)}
            >
              <Icon name="next" />
            </button>
          </div>
          <span className="toolbar-divider" aria-hidden="true" />
          {zoomControls}
        </div>
        <div className="reader-right">
          <div className="reader-actions">{documentActions}</div>
        </div>
      </header>
      <div className="reader-viewport" ref={viewport}>
        <main className="reader-pages" ref={documentRef} aria-keyshortcuts="Alt+3">
          {pages.map((page, index) => (
            <PageSheet
              key={page.id}
              page={page}
              index={index}
              total={pages.length}
              width={pageWidth}
              scale={scale}
              progress={progress}
              printing={printing}
            />
          ))}
        </main>
      </div>
    </div>
  );
}
