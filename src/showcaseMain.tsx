import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import { MarketingLandingPage } from './components/public/MarketingLandingPage';
import { BookDemoModal } from './components/public/BookDemoModal';

const PORTAL_ORIGIN = 'https://portal.eduai.co.ke';
const MARKETPLACE_ORIGIN = 'https://marketplace.eduai.co.ke';

/**
 * Rewrite relative `/api/...` and same-origin `/api/...` calls to the live
 * backend at https://portal.eduai.co.ke/api/... when Showcase is hosted
 * statically on www.eduai.co.ke / eduai.co.ke.
 */
if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
  const host = window.location.hostname.toLowerCase();
  const isStaticShowcaseHost =
    host === 'www.eduai.co.ke' ||
    host === 'eduai.co.ke' ||
    host === 'www.edual.co.ke' ||
    host === 'edual.co.ke';

  if (isStaticShowcaseHost) {
    const originalFetch = window.fetch.bind(window);
    const currentOrigin = window.location.origin;

    window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      try {
        if (typeof input === 'string') {
          if (input.startsWith('/api/')) {
            return originalFetch(`${PORTAL_ORIGIN}${input}`, init);
          }
          if (input.startsWith(`${currentOrigin}/api/`)) {
            return originalFetch(input.replace(currentOrigin, PORTAL_ORIGIN), init);
          }
        } else if (input instanceof URL) {
          if (input.origin === currentOrigin && input.pathname.startsWith('/api/')) {
            const rewritten = new URL(input.pathname + input.search + input.hash, PORTAL_ORIGIN);
            return originalFetch(rewritten, init);
          }
        } else if (typeof Request !== 'undefined' && input instanceof Request) {
          if (input.url.startsWith(`${currentOrigin}/api/`)) {
            const rewrittenUrl = input.url.replace(currentOrigin, PORTAL_ORIGIN);
            return originalFetch(new Request(rewrittenUrl, input), init);
          }
        }
      } catch {
        // Fall through to original fetch if URL parsing fails
      }
      return originalFetch(input, init);
    };
  }
}

const ShowcaseApp: React.FC = () => {
  const [showBookDemo, setShowBookDemo] = useState(false);

  return (
    <>
      <MarketingLandingPage
        onLogin={() => {
          window.location.href = `${PORTAL_ORIGIN}/`;
        }}
        onBookDemo={() => setShowBookDemo(true)}
        onOpenStore={() => {
          window.location.href = `${MARKETPLACE_ORIGIN}/`;
        }}
        onLaunchSimulator={(role: any, modId: string) => {
          const demoRole = encodeURIComponent(String(role || ''));
          const mod = encodeURIComponent(String(modId || ''));
          window.location.href = `${PORTAL_ORIGIN}/?view=showcase&demo=${demoRole}&module=${mod}`;
        }}
        onRegister={(modId: string) => {
          const mod = encodeURIComponent(String(modId || ''));
          window.location.href = `${PORTAL_ORIGIN}/?module=${mod}`;
        }}
      />
      {showBookDemo && <BookDemoModal onClose={() => setShowBookDemo(false)} />}
    </>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ShowcaseApp />
  </React.StrictMode>
);
