#!/usr/bin/env node
/**
 * final-fix.mjs — Final comprehensive fix for all remaining build issues
 */

import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises'
import { dirname, join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SRC = join(ROOT, 'src')
const BUILD_SRC = join(ROOT, 'build-src', 'src')

// Map of missing modules to their correct locations
// Format: [relative_path_from_importer, importer_directory] -> actual_path
const MISSING_MODULES = [
  // From src/utils/envUtils.ts
  { path: 'utils/protectedNamespace.js', locations: [SRC, BUILD_SRC] },
  
  // From src/components/design-system/ThemeProvider.tsx
  { path: 'utils/systemThemeWatcher.js', locations: [SRC, BUILD_SRC] },
  
  // From src/entrypoints/sdk/coreTypes.ts
  { path: 'entrypoints/sdk/coreTypes.generated.js', locations: [SRC, BUILD_SRC] },
  
  // From src/services/compact/microCompact.ts
  { path: 'services/compact/cachedMicrocompact.js', locations: [SRC, BUILD_SRC] },
  { path: 'services/compact/cachedMCConfig.js', locations: [SRC, BUILD_SRC] },
  
  // From various locations
  { path: 'assistant/index.js', locations: [SRC, BUILD_SRC] },
  { path: 'bridge/peerSessions.js', locations: [SRC, BUILD_SRC] },
  { path: 'coordinator/workerAgent.js', locations: [SRC, BUILD_SRC] },
  { path: 'proactive/index.js', locations: [SRC, BUILD_SRC] },
  { path: 'skills/mcpSkills.js', locations: [SRC, BUILD_SRC] },
  { path: 'utils/attributionHooks.js', locations: [SRC, BUILD_SRC] },
  { path: 'utils/udsClient.js', locations: [SRC, BUILD_SRC] },
  { path: 'memdir/memoryShapeTelemetry.js', locations: [SRC, BUILD_SRC] },
  { path: 'devtools.js', locations: [SRC, BUILD_SRC] },
  { path: 'attributionTrailer.js', locations: [SRC, BUILD_SRC] },
  { path: 'memoryShapeTelemetry.js', locations: [SRC, BUILD_SRC] },
  { path: 'types.js', locations: [SRC, BUILD_SRC] },
  
  // Tools
  { path: 'tools/TerminalCaptureTool/prompt.js', locations: [SRC, BUILD_SRC] },
  { path: 'tools/VerifyPlanExecutionTool/constants.js', locations: [SRC, BUILD_SRC] },
  
  // Components
  { path: 'components/messages/MonitorMcpDetailDialog.js', locations: [SRC, BUILD_SRC] },
  { path: 'components/messages/WorkflowDetailDialog.js', locations: [SRC, BUILD_SRC] },
  
  // Text files
  { path: 'utils/yolo-classifier-prompts/auto_mode_system_prompt.txt', locations: [SRC, BUILD_SRC], isText: true },
  { path: 'utils/yolo-classifier-prompts/permissions_anthropic.txt', locations: [SRC, BUILD_SRC], isText: true },
  { path: 'utils/yolo-classifier-prompts/permissions_external.txt', locations: [SRC, BUILD_SRC], isText: true },
]

// Global.d.ts content
const GLOBAL_DTS = `// Global type declarations
declare global {
  interface Array<T> {
    toSorted(compareFn?: (a: T, b: T) => number): T[]
  }
}
export {}
`

async function ensureDir(p) {
  await mkdir(dirname(p), { recursive: true }).catch(() => {})
}

async function createStub(baseDir, relPath, isText = false) {
  const fullPath = join(baseDir, relPath)
  await ensureDir(fullPath)
  
  if (isText) {
    await writeFile(fullPath, '', 'utf8')
    return
  }
  
  const name = basename(relPath).replace(/\.[jt]sx?$/, '')
  const safeName = name.replace(/[^a-zA-Z0-9_$]/g, '_') || 'stub'
  
  const content = `// Auto-generated stub for ${relPath}
export const ${safeName} = null
export default ${safeName}
`
  await writeFile(fullPath, content, 'utf8')
}

async function createGlobalDts() {
  // Create in ink directory
  const inkPath = join(SRC, 'ink', 'global.d.ts')
  await ensureDir(inkPath)
  await writeFile(inkPath, GLOBAL_DTS, 'utf8')
  
  const buildInkPath = join(BUILD_SRC, 'ink', 'global.d.ts')
  await ensureDir(buildInkPath)
  await writeFile(buildInkPath, GLOBAL_DTS, 'utf8')
  
  console.log('  created: ink/global.d.ts')
}

async function main() {
  console.log('🔧 Final fix for remaining build issues...\n')
  
  let count = 0
  
  for (const mod of MISSING_MODULES) {
    for (const location of mod.locations) {
      await createStub(location, mod.path, mod.isText)
      count++
    }
  }
  console.log(`  Created ${count} stubs`)
  
  // Create global.d.ts
  await createGlobalDts()
  
  console.log('\n✅ All fixes applied')
}

main().catch(console.error)
