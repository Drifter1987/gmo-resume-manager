import './app';
import { formatReport, runRoundTrip } from './selftest';
import { APP_VERSION, BUILD_NUMBER } from './version';

function paintBuildBadge(): void {
  const dock = document.getElementById('dock-build');
  if (dock) dock.textContent = `v${APP_VERSION} · build ${BUILD_NUMBER}`;

  document.documentElement.dataset.build = BUILD_NUMBER;
}

/**
 * The icons and the manifest live in `src/public/`, so their addresses are relative to the
 * page itself and work under any sub-path. The page links them directly; this only fills a
 * gap if one is missing, because a second manifest link confuses the browser about which
 * file to read.
 */
function installLinks(): void {
  const at = (name: string): string => new URL(name, document.baseURI).href;

  const add = (rel: string, href: string, extra?: Record<string, string>): void => {
    if (document.querySelector(`link[rel="${rel}"]`)) return;
    const link = document.createElement('link');
    link.rel = rel;
    link.href = href;
    if (extra) {
      for (const key of Object.keys(extra)) link.setAttribute(key, extra[key]);
    }
    document.head.appendChild(link);
  };

  add('manifest', at('manifest.webmanifest'));
  add('apple-touch-icon', at('apple-touch-icon.png'));
  if (!document.querySelector('link[rel="icon"]')) add('icon', at('icon.svg'), { type: 'image/svg+xml' });
}

/**
 * Registers the service worker that makes the app installable and lets it open with no
 * network. It is skipped in a plain dev server and anywhere it cannot run, and a failure
 * is swallowed: an installed copy is a bonus, never a reason for the page to complain.
 *
 * A new build never swaps itself in silently. Once a worker takes over a page that already
 * had one, the page says so and offers a Reload — so a half-typed field is never replaced
 * by a new document under the user's hands.
 */
function registerWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  /* A driven browser has no one to install the app and no reason to keep a cached copy,
     so the test suite runs without the worker in the way. */
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return;

  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].indexOf(location.hostname) !== -1;
  if (!secure) return;

  /* Only an update is news: on the first visit, too, a worker claims the page, and there is
     nothing to reload then. */
  const hadController = Boolean(navigator.serviceWorker.controller);
  const announce = (): void => {
    if (!hadController) return;
    window.dispatchEvent(new Event('app-update-ready'));
  };

  navigator.serviceWorker.addEventListener('controllerchange', announce);

  navigator.serviceWorker
    .register(new URL('sw.js', document.baseURI).href)
    .then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated') announce();
        });
      });
    })
    .catch(() => {
      /* No offline copy; the app works exactly as before. */
    });
}

// Console access for verification: await __gmoResumeTest() prints a full report.
(window as unknown as Record<string, unknown>).__gmoResumeTest = async () => {
  const report = await runRoundTrip();
  console.log(formatReport(report));
  return report;
};

paintBuildBadge();
installLinks();
/* The WebGL backdrop (three.js) is most of the bundle and nothing on screen waits for it,
   so it loads after the app is up instead of before. */
void import('./background')
  .then(({ startBackground }) => startBackground())
  .catch(() => {
    /* the page works without the backdrop */
  });
registerWorker();
