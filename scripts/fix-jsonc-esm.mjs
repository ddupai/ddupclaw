#!/usr/bin/env node
/**
 * fix-jsonc-esm.mjs — Fix jsonc-parser ESM directory imports
 */

import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const ESM_DIR = join(ROOT, 'node_modules/jsonc-parser/lib/esm')

async function fixFile(filePath) {
  let content = await readFile(filePath, 'utf8')
  const original = content
  
  // Fix directory imports like './scanner' to './scanner.js'
  // Also handle nested paths like './impl/format'
  content = content.replace(/from\s+['"]\.\/([^'"]+)['"]/g, (match, path) => {
    if (path.endsWith('.js')) {
      return match
    }
    return `from './${path}.js'`
  })
  
  if (content !== original) {
    await writeFile(filePath, content)
    return true
  }
  return false
}

async function walkDir(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  let fixed = 0
  
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      fixed += await walkDir(fullPath)
    } else if (entry.name.endsWith('.js')) {
      if (await fixFile(fullPath)) {
        console.log(`  fixed: ${fullPath.replace(ROOT, '')}`)
        fixed++
      }
    }
  }
  
  return fixed
}

async function main() {
  console.log('🔧 Fixing jsonc-parser ESM directory imports...\n')
  
  const fixed = await walkDir(ESM_DIR)
  
  console.log(`\n✅ Fixed ${fixed} files total`)
}

main().catch(console.error)
