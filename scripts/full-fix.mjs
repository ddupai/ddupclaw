#!/usr/bin/env node
/**
 * full-fix.mjs — Complete fix for all build issues
 */

import { mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises'
import { dirname, join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BUILD_SRC = join(ROOT, 'build-src', 'src')
const SRC = join(ROOT, 'src')

// All modules that need stubs
const MODULES_TO_STUB = [
  // Core modules
  'protectedNamespace.js',
  'coreTypes.generated.js',
  'devtools.js',
  'attributionHooks.js',
  'systemThemeWatcher.js',
  'udsClient.js',
  'udsMessaging.js',
  'memoryShapeTelemetry.js',
  'attributionTrailer.js',
  'cachedMicrocompact.js',
  
  // Jobs
  'jobs/classifier.js',
  
  // Tools
  'tools/CtxInspectTool/CtxInspectTool.js',
  'tools/ListPeersTool/ListPeersTool.js',
  'tools/MonitorTool/MonitorTool.js',
  'tools/OverflowTestTool/OverflowTestTool.js',
  'tools/PushNotificationTool/PushNotificationTool.js',
  'tools/REPLTool/REPLTool.js',
  'tools/SendUserFileTool/SendUserFileTool.js',
  'tools/SleepTool/SleepTool.js',
  'tools/SnipTool/SnipTool.js',
  'tools/SubscribePRTool/SubscribePRTool.js',
  'tools/SuggestBackgroundPRTool/SuggestBackgroundPRTool.js',
  'tools/TerminalCaptureTool/TerminalCaptureTool.js',
  'tools/TungstenTool/TungstenTool.js',
  'tools/VerifyPlanExecutionTool/VerifyPlanExecutionTool.js',
  'tools/WebBrowserTool/WebBrowserTool.js',
  'tools/WorkflowTool/WorkflowTool.js',
  'tools/WorkflowTool/bundled/index.js',
  'tools/WorkflowTool/createWorkflowCommand.js',
  'tools/DiscoverSkillsTool/prompt.js',
  'tools/SendUserFileTool/prompt.js',
  'tools/SnipTool/prompt.js',
  'tools/WorkflowTool/constants.js',
  
  // Commands
  'commands/agents-platform/index.js',
  'commands/assistant/index.js',
  'commands/buddy/index.js',
  'commands/force-snip.js',
  'commands/fork/index.js',
  'commands/peers/index.js',
  'commands/proactive.js',
  'commands/remoteControlServer/index.js',
  'commands/subscribe-pr.js',
  'commands/torch.js',
  'commands/workflows/index.js',
  
  // Services
  'services/compact/reactiveCompact.js',
  'services/compact/snipCompact.js',
  'services/compact/snipProjection.js',
  'services/contextCollapse/index.js',
  'services/contextCollapse/operations.js',
  'services/contextCollapse/persist.js',
  'services/sessionTranscript/sessionTranscript.js',
  'services/skillSearch/featureCheck.js',
  'services/skillSearch/localSearch.js',
  'services/skillSearch/prefetch.js',
  'services/skillSearch/remoteSkillLoader.js',
  'services/skillSearch/remoteSkillState.js',
  'services/skillSearch/telemetry.js',
  
  // Tasks
  'tasks/LocalWorkflowTask/LocalWorkflowTask.js',
  'tasks/MonitorMcpTask/MonitorMcpTask.js',
  
  // Utils
  'utils/udsMessaging.js',
  'utils/taskSummary.js',
  
  // SDK
  'entrypoints/sdk/runtimeTypes.js',
  'entrypoints/sdk/toolTypes.js',
  
  // Messages
  'components/messages/MonitorMcpDetailDialog.js',
  'components/messages/UserCrossSessionMessage.js',
  'components/messages/UserForkBoilerplateMessage.js',
  'components/messages/UserGitHubWebhookMessage.js',
  'components/messages/WorkflowDetailDialog.js',
  'components/messages/SnipBoundaryMessage.js',
  
  // Types
  'types/connectorText.js',
]

// Text files
const TEXT_FILES = [
  'skills/bundled/verify/SKILL.md',
  'skills/bundled/verify/examples/cli.md',
  'skills/bundled/verify/examples/server.md',
  'utils/yolo-classifier-prompts/auto_mode_system_prompt.txt',
  'utils/yolo-classifier-prompts/permissions_anthropic.txt',
  'utils/yolo-classifier-prompts/permissions_external.txt',
  'utils/ultraplan/prompt.txt',
]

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
  
  const content = `// Auto-generated stub
export const ${safeName} = null
export default ${safeName}
`
  await writeFile(fullPath, content, 'utf8')
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules') yield* walk(p)
    else yield p
  }
}

async function fixFile(filePath) {
  let src = await readFile(filePath, 'utf8')
  let changed = false
  
  // Remove all bun:bundle and stub imports
  const patterns = [
    /import\s*\{\s*feature\s*\}\s*from\s*['"][^'"]*bun-bundle[^'"]*['"];?\n?/g,
    /import\s*\{\s*feature\s*\}\s*from\s*['"][^'"]*stubs\/bun-bundle[^'"]*['"];?\n?/g,
    /import\s*\{\s*feature\s*\}\s*from\s*['"]bun:bundle['"];?\n?/g,
  ]
  
  for (const pattern of patterns) {
    if (pattern.test(src)) {
      src = src.replace(pattern, '')
      changed = true
    }
  }
  
  // Add inline feature if needed and not present
  if (changed && src.includes('feature(') && !src.includes('function feature(') && !src.includes('const feature =')) {
    src = `// feature() replaced with false at build time
const feature = (_name) => false;

${src}`
  }
  
  if (changed) {
    await writeFile(filePath, src, 'utf8')
    return true
  }
  return false
}

async function main() {
  console.log('🔧 Full fix for build issues...\n')
  
  // Step 1: Create stubs in both src/ and build-src/src/
  console.log('Step 1: Creating module stubs...')
  for (const mod of MODULES_TO_STUB) {
    await createStub(SRC, mod)
    await createStub(BUILD_SRC, mod)
  }
  console.log(`  Created ${MODULES_TO_STUB.length * 2} module stubs`)
  
  // Step 2: Create text files
  console.log('Step 2: Creating text file stubs...')
  for (const file of TEXT_FILES) {
    await createStub(SRC, file, true)
    await createStub(BUILD_SRC, file, true)
  }
  console.log(`  Created ${TEXT_FILES.length * 2} text file stubs`)
  
  // Step 3: Fix all imports in build-src
  console.log('Step 3: Fixing imports in build-src...')
  let fixed = 0
  for await (const file of walk(BUILD_SRC)) {
    if (!file.match(/\.[tj]sx?$/)) continue
    if (await fixFile(file)) fixed++
  }
  console.log(`  Fixed ${fixed} files`)
  
  // Step 4: Fix all imports in src
  console.log('Step 4: Fixing imports in src...')
  fixed = 0
  for await (const file of walk(SRC)) {
    if (!file.match(/\.[tj]sx?$/)) continue
    if (await fixFile(file)) fixed++
  }
  console.log(`  Fixed ${fixed} files`)
  
  console.log('\n✅ All fixes applied')
}

main().catch(console.error)
