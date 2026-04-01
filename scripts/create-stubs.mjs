#!/usr/bin/env node
/**
 * create-stubs.mjs — Create all missing stub files for build
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BUILD_SRC = join(ROOT, 'build-src', 'src')

// All missing modules categorized
const MISSING_MODULES = {
  // Tools (feature-gated)
  tools: [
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
  ],
  
  // Commands (feature-gated)
  commands: [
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
  ],
  
  // Services (feature-gated)
  services: [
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
  ],
  
  // Tasks (feature-gated)
  tasks: [
    'tasks/LocalWorkflowTask/LocalWorkflowTask.js',
    'tasks/MonitorMcpTask/MonitorMcpTask.js',
  ],
  
  // Core modules
  core: [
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
    'jobs/classifier.js',
  ],
  
  // Utils
  utils: [
    'utils/udsMessaging.js',
    'utils/taskSummary.js',
  ],
  
  // SDK types
  sdk: [
    'entrypoints/sdk/runtimeTypes.js',
    'entrypoints/sdk/toolTypes.js',
  ],
  
  // Messages (feature-gated)
  messages: [
    'components/messages/MonitorMcpDetailDialog.js',
    'components/messages/UserCrossSessionMessage.js',
    'components/messages/UserForkBoilerplateMessage.js',
    'components/messages/UserGitHubWebhookMessage.js',
    'components/messages/WorkflowDetailDialog.js',
    'components/messages/SnipBoundaryMessage.js',
  ],
  
  // Types
  types: [
    'types/connectorText.js',
  ],
}

// Text files to create
const TEXT_FILES = {
  'skills/bundled/verify/SKILL.md': '',
  'skills/bundled/verify/examples/cli.md': '',
  'skills/bundled/verify/examples/server.md': '',
  'utils/yolo-classifier-prompts/auto_mode_system_prompt.txt': '',
  'utils/yolo-classifier-prompts/permissions_anthropic.txt': '',
  'utils/yolo-classifier-prompts/permissions_external.txt': '',
  'utils/ultraplan/prompt.txt': '',
}

// Create stub for a JS/TS module
async function createModuleStub(relPath) {
  const fullPath = join(BUILD_SRC, relPath)
  const dir = dirname(fullPath)
  
  await mkdir(dir, { recursive: true }).catch(() => {})
  
  // Generate stub content based on file type
  const name = relPath.split('/').pop().replace(/\.[jt]sx?$/, '')
  const safeName = name.replace(/[^a-zA-Z0-9_$]/g, '_') || 'stub'
  
  const content = `// Auto-generated stub for ${relPath}
// This module was removed by dead-code elimination in the published package

export const ${safeName} = null
export default ${safeName}
`
  
  await writeFile(fullPath, content, 'utf8')
}

// Create text file stub
async function createTextStub(relPath, content = '') {
  const fullPath = join(BUILD_SRC, relPath)
  const dir = dirname(fullPath)
  
  await mkdir(dir, { recursive: true }).catch(() => {})
  await writeFile(fullPath, content, 'utf8')
}

// Create bun-bundle stub in correct location
async function createBunBundleStub() {
  const stubPath = join(ROOT, 'stubs', 'bun-bundle.ts')
  const content = `// Stub for bun:bundle — not available outside Bun runtime
// feature() always returns false in the published build

export function feature(_name: string): boolean {
  return false
}

export const MACRO = {
  VERSION: '2.1.88',
  BUILD_TIME: '',
  FEEDBACK_CHANNEL: 'https://github.com/anthropics/claude-code/issues',
  ISSUES_EXPLAINER: 'https://github.com/anthropics/claude-code/issues/new/choose',
  NATIVE_PACKAGE_URL: '@anthropic-ai/claude-code',
  PACKAGE_URL: '@anthropic-ai/claude-code',
  VERSION_CHANGELOG: '',
}
`
  
  await mkdir(dirname(stubPath), { recursive: true }).catch(() => {})
  await writeFile(stubPath, content, 'utf8')
  console.log('  created: stubs/bun-bundle.ts')
  
  // Also create .js version for build-src
  const jsStubPath = join(BUILD_SRC, 'stubs', 'bun-bundle.js')
  await mkdir(dirname(jsStubPath), { recursive: true }).catch(() => {})
  await writeFile(jsStubPath, content.replace(/: string/g, '').replace(/: boolean/g, ''), 'utf8')
  console.log('  created: build-src/src/stubs/bun-bundle.js')
}

// Main
async function main() {
  console.log('🔧 Creating missing stub files...\n')
  
  let count = 0
  
  // Create module stubs
  for (const [category, modules] of Object.entries(MISSING_MODULES)) {
    for (const mod of modules) {
      await createModuleStub(mod)
      count++
    }
  }
  console.log(`  created ${count} module stubs`)
  
  // Create text file stubs
  let textCount = 0
  for (const [path, content] of Object.entries(TEXT_FILES)) {
    await createTextStub(path, content)
    textCount++
  }
  console.log(`  created ${textCount} text file stubs`)
  
  // Create bun-bundle stub
  await createBunBundleStub()
  
  console.log('\n✅ All stubs created')
}

main().catch(console.error)
