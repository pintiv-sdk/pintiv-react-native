/**
 * Builds the package: the JavaScript API (src/ → lib/module, ES modules, and lib/typescript, the
 * types) and the Expo config plugin (plugin/src → plugin/build, CommonJS), with TypeScript's own
 * compiler and nothing else. The public repo's tree runs this same file as build.mts
 * (`npm run build`), so both builds are one.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// In the monorepo one folder down; in the public tree at its root, beside package.json.
const root = existsSync(join(here, 'package.json')) ? here : dirname(here);
const tsc = createRequire(join(root, 'package.json')).resolve('typescript/bin/tsc');

for (const out of ['lib', join('plugin', 'build')]) rmSync(join(root, out), { recursive: true, force: true });
for (const project of ['tsconfig.build.json', join('plugin', 'tsconfig.json')]) {
  execFileSync(process.execPath, [tsc, '-p', join(root, project)], { cwd: root, stdio: 'inherit' });
}
console.log('Built lib/module, lib/typescript and plugin/build.');
