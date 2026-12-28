import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { RefreshCw, Home } from 'lucide-react';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { Button } from '@/components/ui/button';

const CHUNK_RELOAD_KEY = 'ivote_chunk_reload_ts';

export function isChunkLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Loading chunk') ||
    msg.includes('ChunkLoadError')
  );
}

export function triggerSafeChunkReload(): boolean {
  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0');
    if (Date.now() - lastReload > 15_000) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {
    window.location.reload();
    return true;
  }
  return false;
}

export function RouteErrorBoundary() {
  const error = useRouteError();
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    if (chunkError) {
      triggerSafeChunkReload();
    }
  }, [chunkError]);

  const title = chunkError
    ? 'A new version of iVote is available'
    : isRouteErrorResponse(error)
      ? `${error.status} — ${error.statusText || 'Page Error'}`
      : 'Something went wrong';

  const description = chunkError
    ? 'We just updated iVote with new improvements. Refresh this page to load the latest version.'
    : 'We encountered an unexpected problem loading this page. Reloading usually fixes it immediately.';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 py-12 text-center">
      <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface-card p-8 shadow-sm">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>
        <h1 className="mt-6 text-xl font-bold text-ink-primary">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{description}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reload Page
          </Button>
          <Button variant="outline" asChild>
            <Link to="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              Return Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
