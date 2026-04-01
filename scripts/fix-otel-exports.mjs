#!/usr/bin/env node
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules/@opentelemetry')

async function fixPackage(pkgPath) {
  const pkgJsonPath = join(NM, pkgPath, 'package.json')
  try {
    const pkgJson = JSON.parse(await readFile(pkgJsonPath, 'utf8'))
    let changed = false;

    if (!pkgJson.exports) pkgJson.exports = {};
    if (!pkgJson.exports['.']) {
        pkgJson.exports['.'] = {
            esnext: './build/esnext/index.js',
            module: './build/esm/index.js',
            types: './build/src/index.d.ts',
            default: './build/esm/index.js'
        };
        changed = true;
    }

    if (pkgJson.exports['.'].default !== './build/esm/index.js') {
        pkgJson.exports['.'].default = './build/esm/index.js';
        changed = true;
    }
    if (pkgJson.exports['.'].import !== './build/esm/index.js') {
        pkgJson.exports['.'].import = './build/esm/index.js';
        changed = true;
    }
    if (pkgJson.type !== 'module') {
      pkgJson.type = 'module'
      changed = true;
    }
    
    if (changed) {
      await writeFile(pkgJsonPath, JSON.stringify(pkgJson, null, 2))
      console.log(`  fixed: ${pkgPath}`)
    } else {
      console.log(`  skipping ${pkgPath} (already has ESM exports and type: module)`)
    }
  } catch (e) {
    console.log(`  error: ${pkgPath} - ${e.message}`)
  }
}

async function main() {
  console.log('🔧 Fixing OpenTelemetry packages ESM exports...\n')
  const packages = await readdir(NM)
  for (const pkg of packages) {
    await fixPackage(pkg)
  }
  console.log('\n✅ Done')
}

main().catch(console.error)
