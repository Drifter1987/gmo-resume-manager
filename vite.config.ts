import { defineConfig } from 'vite';

const stamp = new Date()
  .toISOString()
  .slice(0, 16)
  .replace(/[-:]/g, '')
  .replace('T', '.');

const envBuild = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  ?.BUILD_NUMBER;

export default defineConfig({
  root: 'src',
  base: './',
  /* Copied to the root of the build as they are: the manifest, its icons and the service
     worker, whose paths inside it must stay relative to where it lands. */
  publicDir: 'public',
  build: {
    outDir: '../dist',
    emptyOutDir: true
  },
  define: {
    __BUILD_NUMBER__: JSON.stringify(envBuild || stamp)
  }
});
