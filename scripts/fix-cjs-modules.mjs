#!/usr/bin/env node
/**
 * fix-cjs-modules.mjs — Create ESM wrappers for CommonJS modules
 */

import { writeFile, readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules')

const PACKAGES_TO_FIX = [
  'jsonc-parser',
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
    
    const mainFile = pkgJson.module || pkgJson.main || 'index.js'
    const exports = await getExportsFromCJS(join(fullPath, mainFile))
    
    // Create wrapper for main entry
    const wrapperContent = `// ESM wrapper for ${pkgPath}
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const pkg = require('./${mainFile}')
export default pkg
${exports}
`
    
    const wrapperPath = join(fullPath, 'esm-wrapper.mjs')
    await writeFile(wrapperPath, wrapperContent)
    
    // Update package.json
    pkgJson.type = 'module'
    pkgJson.main = 'esm-wrapper.mjs'
    pkgJson.exports = {
      '.': './esm-wrapper.mjs',
    }
    
    // For jsonc-parser, also export lib/esm/main.js
    if (pkgPath === 'jsonc-parser') {
      const esmMainPath = join(fullPath, 'lib/esm/main.js')
      const esmExports = await getExportsFromCJS(esmMainPath)
      
      const esmWrapper = `// ESM wrapper for ${pkgPath}/lib/esm/main.js
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const pkg = require('../../lib/esm/main.js')
export default pkg
${esmExports}
`
      
      await writeFile(join(fullPath, 'lib/esm-wrapper.mjs'), esmWrapper)
      pkgJson.exports['./lib/esm/main.js'] = './lib/esm-wrapper.mjs'
    }
    
    await writeFile(pkgJsonPath, JSON.stringify(pkgJson, null, 2))
    console.log(`  fixed: ${pkgPath}`)
  } catch (e) {
    console.log(`  error: ${pkgPath} - ${e.message}`)
  }
}

async function getExportsFromCJS(filePath) {
  try {
    const content = await readFile(filePath, 'utf8')
    const exports = new Set()
    
    // Match exports.xxx = 
    let m
    const exportRe = /exports\.(\w+)\s*=/g
    while ((m = exportRe.exec(content)) !== null) {
      exports.add(m[1])
    }
    
    // Match Object.defineProperty(exports, "xxx"
    const definePropRe = /Object\.defineProperty\(exports,\s*"(\w+)"/g
    while ((m = definePropRe.exec(content)) !== null) {
      exports.add(m[1])
    }
    
    if (exports.size === 0) {
      return '// No exports found'
    }
    
    return Array.from(exports).map(e => `export const ${e} = pkg.${e}`).join('\n')
  } catch (e) {
    return '// Could not determine exports'
  }
}

async function main() {
  console.log('🔧 Creating ESM wrappers for CommonJS packages...\n')
  
  for (const pkg of PACKAGES_TO_FIX) {
    await fixPackage(pkg)
  }
  
  console.log('\n✅ Done')
}

main().catch(console.error)
