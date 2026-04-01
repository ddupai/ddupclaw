#!/usr/bin/env node
/**
 * replace-imports.mjs - Replace private package imports with adapter imports
 */

import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SRC = join(ROOT, 'src')

const REPLACEMENTS = [
  {
    from: /from ['"]@anthropic-ai\/sandbox-runtime['"]/g,
    to: "from '../../adapters/sandbox/index.js'",
    files: ['src/utils/sandbox/sandbox-adapter.ts']
  },
  {
    from: /from ['"]@anthropic-ai\/mcpb['"]/g,
    to: "from '../../adapters/mcpb/index.js'",
    files: ['src/utils/plugins/mcpbHandler.ts', 'src/utils/dxt/helpers.ts']
  },
  {
    from: /from ['"]@anthropic-ai\/claude-agent-sdk['"]/g,
    to: "from '../../adapters/claude-agent-sdk/index.js'",
    files: ['src/cli/print.ts']
  },
  {
    from: /from ['"]@ant\/computer-use-mcp['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/utils/computerUse/*.ts', 'src/utils/computerUse/*.tsx']
  },
  {
    from: /from ['"]@ant\/computer-use-mcp\/types['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/utils/computerUse/*.ts', 'src/utils/computerUse/*.tsx']
  },
  {
    from: /from ['"]@ant\/computer-use-mcp\/sentinelApps['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/components/permissions/ComputerUseApproval/*.tsx']
  },
  {
    from: /from ['"]@ant\/computer-use-input['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/utils/computerUse/*.ts']
  },
  {
    from: /from ['"]@ant\/computer-use-swift['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/utils/computerUse/*.ts']
  },
  {
    from: /from ['"]@ant\/claude-for-chrome-mcp['"]/g,
    to: "from '../../adapters/computer-use/index.js'",
    files: ['src/utils/claudeInChrome/*.ts', 'src/skills/bundled/*.ts']
  },
]

async function walkDir(dir, pattern = /.*/) {
  const entries = await readdir(dir, { withFileTypes: true })
  let files = []
  
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files = files.concat(await walkDir(fullPath, pattern))
    } else if (pattern.test(entry.name)) {
      files.push(fullPath)
    }
  }
  
  return files
}

async function replaceInFile(filePath, replacements) {
  let content = await readFile(filePath, 'utf8')
  const original = content
  
  for (const { from, to } of replacements) {
    content = content.replace(from, to)
  }
  
  if (content !== original) {
    await writeFile(filePath, content)
    return true
  }
  return false
}

async function main() {
  console.log('🔧 Replacing private package imports with adapter imports...\n')
  
  let totalFixed = 0
  
  for (const { from, to, files: patterns } of REPLACEMENTS) {
    for (const pattern of patterns) {
      const isGlob = pattern.includes('*')
      
      if (isGlob) {
        const dir = dirname(pattern.replace('/**', '').replace('/*', ''))
        const basePattern = pattern.split('/').pop()
        const regex = new RegExp(basePattern.replace('*', '.*'))
        
        try {
          const files = await walkDir(join(ROOT, dir), regex)
          for (const file of files) {
            if (await replaceInFile(file, [{ from, to }])) {
              console.log(`  fixed: ${file.replace(ROOT, '')}`)
              totalFixed++
            }
          }
        } catch (e) {
          // Directory doesn't exist
        }
      } else {
        const filePath = join(ROOT, pattern)
        try {
          if (await replaceInFile(filePath, [{ from, to }])) {
            console.log(`  fixed: ${pattern}`)
            totalFixed++
          }
        } catch (e) {
          // File doesn't exist
        }
      }
    }
  }
  
  console.log(`\n✅ Fixed ${totalFixed} files total`)
}

main().catch(console.error)
