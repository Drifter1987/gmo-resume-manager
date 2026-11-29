/*
 * Checks the finished build for the things the install needs. Every one of them fails
 * silently in a browser — a manifest that 404s, an icon that is not there, a path that
 * only works at the root of a domain — so the build says so instead.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const problems = [];

function need(relative, why) {
  if (!existsSync(join(DIST, relative))) problems.push(`${relative} is missing — ${why}`);
}

if (!existsSync(join(DIST, 'index.html'))) {
  problems.push('dist/index.html is missing — the build wrote nothing');
} else {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');

  const manifest = /<link[^>]+rel="manifest"[^>]+href="([^"]+)"/i.exec(html);
  if (!manifest) {
    problems.push('dist/index.html has no manifest link — the browser cannot offer to install');
  } else {
    const href = manifest[1];
    if (/^https?:/i.test(href)) {
      /* An absolute address is fine as long as it points at this build. */
      problems.push(`the manifest is linked from another origin (${href})`);
    } else if (href.startsWith('/')) {
      problems.push(`the manifest path is absolute (${href}) — it breaks under a sub-path such as /gmo-resume-manager/`);
    } else {
      const file = resolve(DIST, href);
      if (!existsSync(file)) problems.push(`the manifest link points at ${href}, which is not in the build`);
    }
  }

  ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].forEach((name) => {
    need(name, 'the install and the home-screen icon need it');
  });
}

if (problems.length) {
  process.stderr.write('\nThe build cannot be installed:\n');
  problems.forEach((problem) => process.stderr.write(`  - ${problem}\n`));
  process.stderr.write('\n');
  process.exit(1);
}

process.stdout.write('build check: manifest, icons and the service worker are all in place\n');
