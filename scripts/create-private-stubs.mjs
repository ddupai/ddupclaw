#!/usr/bin/env node
/**
 * create-private-stubs.mjs — Create stubs for private/unavailable packages
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const NM = join(ROOT, 'node_modules')

const PACKAGES = {
  '@anthropic-ai/sandbox-runtime': {
    exports: ['SandboxManager', 'SandboxRuntimeConfigSchema', 'SandboxViolationStore'],
  },
  '@anthropic-ai/claude-agent-sdk': {
    exports: [],
  },
  '@anthropic-ai/mcpb': {
    exports: [],
  },
  '@ant/claude-for-chrome-mcp': {
    exports: ['BROWSER_TOOLS', 'createClaudeForChromeMcpServer'],
  },
  '@ant/computer-use-input': {
    exports: [],
  },
  '@ant/computer-use-mcp': {
    exports: [
      'API_RESIZE_PARAMS',
      'DEFAULT_GRANT_FLAGS',
      'targetImageSize',
      'bindSessionContext',
      'buildComputerUseTools',
      'createComputerUseMcpServer',
    ],
    subpaths: {
      'types': ['DEFAULT_GRANT_FLAGS'],
      'sentinelApps': ['getSentinelCategory'],
    },
  },
  '@ant/computer-use-swift': {
    exports: [],
  },
  '@commander-js/extra-typings': {
    exports: ['Command', 'Option', 'InvalidArgumentError'],
  },
  'color-diff-napi': {
    exports: ['ColorDiff', 'ColorFile', 'getSyntaxTheme'],
  },
}

function generateStubContent(exports) {
  const lines = [
    `// Auto-generated stub`,
    `const _noop = () => {}`,
    `const _noopClass = class {}`,
    ``,
  ]
  
  for (const name of exports) {
    if (name === name.toUpperCase() && name.includes('_')) {
      lines.push(`export const ${name} = {}`)
    } else if (name.startsWith('create') || name.startsWith('get') || name.startsWith('bind') || name.startsWith('build')) {
      lines.push(`export const ${name} = _noop`)
    } else if (name[0] === name[0].toUpperCase()) {
      lines.push(`export const ${name} = _noopClass`)
    } else {
      lines.push(`export const ${name} = null`)
    }
  }
  
  lines.push(`export default {}`)
  lines.push('')
  
  return lines.join('\n')
}

async function createStub(pkgPath, config) {
  const fullPath = join(NM, pkgPath)
  await mkdir(fullPath, { recursive: true })
  
  const pkgJson = {
    type: 'module',
    main: 'index.js',
    exports: { '.': './index.js' },
  }
  
  if (config.subpaths) {
    for (const subpath of Object.keys(config.subpaths)) {
      pkgJson.exports[`./${subpath}`] = `./${subpath}/index.js`
    }
  }
  
  await writeFile(join(fullPath, 'package.json'), JSON.stringify(pkgJson, null, 2))
  await writeFile(join(fullPath, 'index.js'), generateStubContent(config.exports))
  
  console.log(`  created: ${pkgPath}`)
  
  if (config.subpaths) {
    for (const [subpath, exports] of Object.entries(config.subpaths)) {
      const subpathFull = join(fullPath, subpath)
      await mkdir(subpathFull, { recursive: true })
      
      const subPkgJson = {
        type: 'module',
        main: 'index.js',
        exports: { '.': './index.js' },
      }
      
      await writeFile(join(subpathFull, 'package.json'), JSON.stringify(subPkgJson, null, 2))
      await writeFile(join(subpathFull, 'index.js'), generateStubContent(exports))
      
      console.log(`  created: ${pkgPath}/${subpath}`)
    }
  }
}

async function main() {
  console.log('🔧 Creating stubs for private packages...\n')
  
  for (const [pkg, config] of Object.entries(PACKAGES)) {
    await createStub(pkg, config)
  }
  
  console.log('\n✅ All stubs created')
}

main().catch(console.error)
