#!/usr/bin/env node
/**
 * fix-stubs.mjs — Fix duplicate exports in stub files
 */

import { readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BUILD_SRC = join(ROOT, 'build-src', 'src')

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules') yield* walk(p)
    else yield p
  }
}

async function main() {
  console.log('🔧 Fixing stub files with duplicate exports...\n')
  
  let fixed = 0
  
  for await (const file of walk(BUILD_SRC)) {
    if (!file.endsWith('.js')) continue
    
    let src = await readFile(file, 'utf8')
    
    // Check for duplicate exports pattern
    if (src.includes('export default function') && src.includes('export const')) {
      const name = basename(file, '.js')
      const safeName = name.replace(/[^a-zA-Z0-9_$]/g, '_') || 'stub'
      
      // Replace with single export
      src = `// Auto-generated stub
export const ${safeName} = null
export default ${safeName}
`
      await writeFile(file, src, 'utf8')
      fixed++
    }
  }
  
  console.log(`✅ Fixed ${fixed} stub files`)
}

main().catch(console.error)
