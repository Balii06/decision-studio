import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const outputDirectory = await mkdtemp(join(tmpdir(), 'decision-den-tests-'));
const outputFile = join(outputDirectory, 'color.test.mjs');

try {
  await build({
    entryPoints: [join(import.meta.dirname, 'tests', 'color.test.ts')],
    bundle: true,
    define: { __DD_REVIEW_PILOT__: 'true' },
    platform: 'node',
    format: 'esm',
    outfile: outputFile,
    external: ['node:assert/strict', 'node:test'],
  });
  await import(pathToFileURL(outputFile));
} finally {
  await rm(outputDirectory, { recursive: true, force: true });
}
