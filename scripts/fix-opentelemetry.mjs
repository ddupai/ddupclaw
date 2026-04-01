#!/usr/bin/env node
/**
 * fix-opentelemetry.mjs — Create ESM wrappers for OpenTelemetry CommonJS modules
 */

import { writeFile, readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules')

const PACKAGES_TO_FIX = [
  '@opentelemetry/resources',
  '@opentelemetry/core',
  '@opentelemetry/sdk-trace-base',
  '@opentelemetry/sdk-metrics',
  '@opentelemetry/sdk-logs',
  '@opentelemetry/api-logs',
  '@opentelemetry/semantic-conventions',
]

async function fixPackage(pkgPath) {
  const fullPath = join(NM, pkgPath)
  const pkgJsonPath = join(fullPath, 'package.json')
  
  try {
    const pkgJson = JSON.parse(await readFile(pkgJsonPath, 'utf8'))
    
    if (pkgJson.type === 'module') {
      console.log(`  skipping ${pkgPath} (already ESM)`)
      return
    }
    
    const mainFile = pkgJson.main || 'index.js'
    
    const wrapperContent = `// ESM wrapper for ${pkgPath}
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const pkg = require('./${mainFile}')
export default pkg
export const { ${Object.keys(await import(join(fullPath, mainFile)).catch(() => ({}))).join(', ')} } = pkg
`
    
    const wrapperPath = join(fullPath, 'esm-wrapper.mjs')
    await writeFile(wrapperPath, wrapperContent)
    
    pkgJson.type = 'module'
    pkgJson.main = 'esm-wrapper.mjs'
    pkgJson.exports = {
      '.': './esm-wrapper.mjs',
    }
    
    await writeFile(pkgJsonPath, JSON.stringify(pkgJson, null, 2))
    console.log(`  fixed: ${pkgPath}`)
  } catch (e) {
    console.log(`  error: ${pkgPath} - ${e.message}`)
  }
}

async function main() {
  console.log('🔧 Creating ESM wrappers for OpenTelemetry packages...\n')
  
  for (const pkg of PACKAGES_TO_FIX) {
    await fixPackage(pkg)
  }
  
  console.log('\n✅ Done')
}

main().catch(console.error)
