#!/usr/bin/env node
/**
 * fix-otel-cjs.mjs — Fix OpenTelemetry CJS require in ESM context
 */

import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules/@opentelemetry')

async function fixFile(filePath) {
  let content = await readFile(filePath, 'utf8')
  const original = content
  
  // Replace require with dynamic import pattern
  // This handles the pattern: require('./getMachineId-darwin').getMachineId
  content = content.replace(
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\.\s*(\w+)/g,
    "(await import('$1')).$2"
  )
  
  // Also handle: require('./something')
  content = content.replace(
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    "(await import('$1')).default || (await import('$1'))"
  )
  
  if (content !== original) {
    await writeFile(filePath, content, 'utf8')
    return true
  }
  return false
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  let fixed = 0
  
  for (const entry of entries) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) {
      fixed += await walk(p)
    } else if (entry.isFile() && p.endsWith('.js')) {
      if (await fixFile(p)) {
        fixed++
      }
    }
  }
  
  return fixed
}

async function main() {
  console.log('🔧 Fixing OpenTelemetry CJS require in ESM context...\n')
  
  let totalFixed = 0
  
  try {
    const stats = await stat(NM)
    if (stats.isDirectory()) {
      totalFixed = await walk(NM)
    }
  } catch {
    console.log('No @opentelemetry packages found')
    return
  }
  
  console.log(`\n✅ Fixed ${totalFixed} files total`)
}

main().catch(console.error)
