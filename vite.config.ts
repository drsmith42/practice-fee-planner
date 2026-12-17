import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
) as { version?: string };

const appVersion = pkg.version || '2.4.0';
const buildId = new Date().toISOString();
const releaseNotes =
  'Cross-platform Windows & Mac polish, Chrome/Edge/Brave/Arc desktop install support, and OS-aware shortcuts';

function writeVersionManifestPlugin(): Plugin {
  return {
    name: 'write-version-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = path.join(rootDir, 'dist');
      fs.mkdirSync(distDir, { recursive: true });
      fs.writeFileSync(
        path.join(distDir, 'version.json'),
        JSON.stringify(
          {
            version: appVersion,
            buildId,
            notes: releaseNotes,
          },
          null,
          2
        )
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile(), writeVersionManifestPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_RELEASE_NOTES__: JSON.stringify(releaseNotes),
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
  },
});
