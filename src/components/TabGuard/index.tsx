import { Activity, type ReactNode } from 'react';
import { useTabLock } from './useTabLock';
import './style.css';

interface TabGuardProps {
  siteId: string;
  edition: number;
  preview: boolean;
  children: ReactNode;
}

export function TabGuard({ preview, ...props }: TabGuardProps) {
  // Keep the existing local-only experience in browsers without Web Locks.
  if (preview || !navigator.locks) return props.children;
  return <PlayTab key={props.siteId} {...props} />;
}

function PlayTab({ siteId, edition, children }: Omit<TabGuardProps, 'preview'>) {
  const { status, session } = useTabLock(siteId);
  return (
    <>
      {session > 0 && (
        <Activity key={session} mode={status === 'playing' ? 'visible' : 'hidden'}>
          {children}
        </Activity>
      )}
      {(status === 'waiting' || status === 'error') && (
        <WaitingPage edition={edition} waiting={status === 'waiting'} />
      )}
    </>
  );
}

function focusWaitingPage(page: HTMLElement | null) {
  page?.focus({ preventScroll: true });
}

function WaitingPage({ edition, waiting }: { edition: number; waiting: boolean }) {
  return (
    <main
      className="tab-guard"
      ref={focusWaitingPage}
      tabIndex={-1}
      aria-labelledby="tab-guard-title"
    >
      <div className="tab-guard-panel">
        <svg width="72" height="60" viewBox="0 0 72 60" fill="none" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
            <rect x="3" y="4" width="50" height="38" rx="6" fill="#e2e5ff" />
            <rect x="18" y="17" width="50" height="38" rx="6" fill="white" />
            <path d="M18 28h50" />
            <path d="M25 22.5h.5m5 0h.5m5 0h.5" strokeLinecap="round" />
            <path d="M39 37v9m8-9v9" strokeWidth="4" strokeLinecap="round" />
          </g>
        </svg>
        <p className="tab-guard-edition">PQR · 第 {edition} 期</p>
        <h1 id="tab-guard-title">{waiting ? '本期已在其他标签页打开' : '暂时无法打开本期'}</h1>
        <p role="status">
          {waiting
            ? '请在原标签页继续答题。关闭原标签页后，此页会自动读取最新进度。'
            : '浏览器无法确认本期是否已在其他标签页打开。请关闭重复的页面后重试。'}
        </p>
        <div className="tab-guard-actions">
          {!waiting && (
            <button type="button" onClick={() => window.location.reload()}>
              重新尝试
            </button>
          )}
          <a href="/" tabIndex={0}>
            返回首页
          </a>
        </div>
      </div>
    </main>
  );
}
