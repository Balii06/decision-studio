import { context } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = dirname(fileURLToPath(import.meta.url));
const reviewPilot = process.argv.includes('--review-pilot');
const development = reviewPilot || process.argv.includes('--development');
const buildName = reviewPilot ? 'review-pilot' : development ? 'development' : 'community';
const output = join(root, 'dist', buildName);
await mkdir(output, { recursive: true });
let ui = await readFile(join(root, 'ui.html'), 'utf8');
// Shared product UI; the build flag only controls licensing environment and debug output.
const { buildInhouseUi } = await import('./scripts/build-inhouse-ui.mjs');
ui = await buildInhouseUi(ui, { iconCatalog: development, reviewPilot });
await writeFile(join(output, 'ui.html'), ui);
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
manifest.main = 'code.js';
manifest.ui = 'ui.html';
// Keep the registered plugin ID in development builds. Figma requires an ID
// before its plugin sandbox can use clientStorage (including license state).
if (development) {
  manifest.name += reviewPilot ? ' — Review Pilot' : ' — Development';
  manifest.networkAccess.allowedDomains.push('https://api.iconify.design');
  manifest.networkAccess.reasoning = 'Decision Studio connects to its licensing service and requests public icon collections and SVGs from Iconify. Figma document contents are never transmitted.';
}
await writeFile(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2));
const buildContext = await context({
  absWorkingDir: root,
  entryPoints: [join(root, 'code.ts')],
  bundle: true,
  outfile: join(output, 'code.js'),
  define: { __DD_DEVELOPMENT__: String(development), __DD_REVIEW_PILOT__: String(reviewPilot) },
  minify: !development,
  // Keep newer syntax out of the pilot sandbox. The UI runs separately.
  target: reviewPilot ? 'es2017' : 'es2020',
});

if (process.argv.includes('--watch')) {
  await buildContext.watch();
  console.log('Watching for changes...');
} else {
  await buildContext.rebuild();
  await buildContext.dispose();
  // Release the complete dist/community bundle; do not pair it with the legacy root UI.
  console.log(`Built ${buildName} plugin: ${output}`);
}
