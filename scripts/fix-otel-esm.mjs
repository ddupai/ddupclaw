#!/usr/bin/env node
/**
 * fix-otel-esm.mjs — Fix OpenTelemetry ESM directory imports
 */

import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules/@opentelemetry')

async function fixFile(filePath, baseDir) {
  let content = await readFile(filePath, 'utf8')
  const original = content
  
  // Find all imports/exports that need fixing
  // Match both './path' and '../path' patterns
  const matches = [...content.matchAll(/(from|export\s+\*\s+from|export\s+\{[^}]+\}\s+from)\s+['"](\.\.?\/[^'"]+)['"]/g)]
  
  for (const match of matches.reverse()) {
    const [fullMatch, keyword, importPath] = match
    if (importPath.endsWith('.js')) continue
    
    // Resolve the full path
    const fullPath = resolve(baseDir, importPath)
    let newPath = importPath
    
    // Check if file with .js extension exists first
    try {
      const s = await stat(fullPath + '.js')
      if (s.isFile()) {
        newPath = `${importPath}.js`
      }
    } catch {
      // Check if it's a directory with index.js
      try {
        const s = await stat(fullPath)
        if (s.isDirectory()) {
          // Check if index.js exists
          try {
            await stat(join(fullPath, 'index.js'))
            newPath = `${importPath}/index.js`
          } catch {
            // Directory without index.js, try .js extension
            newPath = `${importPath}.js`
          }
        } else {
          newPath = `${importPath}.js`
        }
      } catch {
        // Default to .js extension
        newPath = `${importPath}.js`
      }
    }
    
    const newMatch = fullMatch.replace(`'${importPath}'`, `'${newPath}'`).replace(`"${importPath}"`, `"${newPath}"`)
    content = content.slice(0, match.index) + newMatch + content.slice(match.index + fullMatch.length)
  }
  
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
    } else if (entry.name.endsWith('.js') && !entry.name.endsWith('.min.js')) {
      if (await fixFile(fullPath, dir)) {
        fixed++
      }
    }
  }
  
  return fixed
}

async function main() {
  console.log('🔧 Fixing OpenTelemetry ESM directory imports...\n')
  
  const packages = await readdir(NM)
  let totalFixed = 0
  
  for (const pkg of packages) {
    const esmDir = join(NM, pkg, 'build/esm')
    try {
      const fixed = await walkDir(esmDir)
      if (fixed > 0) {
        console.log(`  fixed ${fixed} files in @opentelemetry/${pkg}`)
        totalFixed += fixed
      }
    } catch (e) {
      // Skip if no ESM dir
    }
  }
  
  console.log(`\n✅ Fixed ${totalFixed} files total`)
}

main().catch(console.error)
