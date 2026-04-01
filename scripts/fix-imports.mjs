#!/usr/bin/env node
/**
 * fix-imports.mjs — Fix import paths in build-src
 */

import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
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
  console.log('🔧 Fixing import paths in build-src...\n')
  
  let fixed = 0
  
  for await (const file of walk(BUILD_SRC)) {
    if (!file.match(/\.[tj]sx?$/)) continue
    
    let src = await readFile(file, 'utf8')
    let changed = false
    
    // Fix bun-bundle imports - replace with inline feature function
    if (src.includes("from '../stubs/bun-bundle.js'") || 
        src.includes("from '../../stubs/bun-bundle.js'") ||
        src.includes("from '../../../stubs/bun-bundle.js'")) {
      
      // Remove the import
      src = src.replace(/import\s*\{\s*feature\s*\}\s*from\s*['"][.\/]*stubs\/bun-bundle\.js['"];?\n?/g, '')
      
      // Add inline feature function if not already present
      if (!src.includes('function feature(')) {
        src = `// feature() replaced with false at build time
const feature = (_name: string): boolean => false;

${src}`
      }
      changed = true
    }
    
    // Fix other stub imports that might be wrong
    if (src.includes("from 'bun:bundle'") || src.includes('from "bun:bundle"')) {
      src = src.replace(/import\s*\{\s*feature\s*\}\s*from\s*['"]bun:bundle['"];?\n?/g, '')
      if (!src.includes('function feature(')) {
        src = `// feature() replaced with false at build time
const feature = (_name: string): boolean => false;

${src}`
      }
      changed = true
    }
    
    if (changed) {
      await writeFile(file, src, 'utf8')
      fixed++
    }
  }
  
  console.log(`✅ Fixed ${fixed} files`)
}

main().catch(console.error)
