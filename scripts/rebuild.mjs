#!/usr/bin/env node
/**
 * rebuild.mjs — Rebuild with bundled OpenTelemetry packages
 */

import { stat } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const VERSION = '2.1.88'
const BUILD = join(ROOT, 'build-src')
const ENTRY = join(BUILD, 'entry.ts')
const OUT_DIR = join(ROOT, 'dist')
const OUT_FILE = join(OUT_DIR, 'cli.js')

console.log('🔨 Rebuilding with bundled OpenTelemetry packages...\n')

const externalPackages = [
  '--external:bun:*',
  '--external:@anthropic-ai/*',
  '--external:@ant/*',
  '--external:color-diff-napi',
  '--external:@commander-js/*',
  '--external:@opentelemetry/exporter-*',
  '--external:modifiers-napi',
  '--external:fflate',
  '--external:@azure/identity',
  '--external:sharp',
  '--external:audio-capture-napi',
  '--external:turndown',
  '--external:@smithy/*',
  '--external:@aws-sdk/*',
]

const loaders = [
  '--loader:.md=text',
  '--loader:.txt=text',
]

const esbuildCmd = [
  'npx esbuild',
  `"${ENTRY}"`,
  '--bundle',
  '--platform=node',
  '--target=node18',
  '--format=esm',
  `--outfile="${OUT_FILE}"`,
  `--banner:js=$'#!/usr/bin/env node\\n// Claude Code v${VERSION} (built from source)\\n// Copyright (c) Anthropic PBC. All rights reserved.\\n'`,
  ...externalPackages,
  ...loaders,
  '--allow-overwrite',
  '--log-level=warning',
  '--log-limit=0',
  '--sourcemap',
].join(' ')

try {
  execSync(esbuildCmd, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
  })
  
  const size = (await stat(OUT_FILE)).size
  console.log(`\n✅ Build succeeded: ${OUT_FILE}`)
  console.log(`   Size: ${(size / 1024 / 1024).toFixed(1)}MB`)
  console.log(`\n   Usage:  node ${OUT_FILE} --version`)
} catch (e) {
  console.error('\n❌ Build failed')
  process.exit(1)
}
