#!/usr/bin/env node
/**
 * patch-otel-esm-direct.mjs — Point all @opentelemetry packages directly to their
 * real ESM build files instead of CJS esm-wrapper.mjs shims (which lose named exports).
 * Also fixes missing .js extensions in all relative imports in build/esm/ directories.
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'fs';
import { resolve, join, dirname } from 'path';

// Walk a directory recursively, yielding .js file paths
function* walkJs(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkJs(full);
    else if (entry.name.endsWith('.js')) yield full;
  }
}

// Only these are real file extensions (not e.g. 'lodash.merge' where '.merge' is a package name part)
const REAL_EXT = /\.(js|mjs|cjs|ts|tsx|jsx|json|node)$/;

// Resolve a relative import path: check if it's a file.js or a dir/index.js
function resolveImportPath(fromFile, importPath) {
  const base = join(dirname(fromFile), importPath);

  // If already has a real file extension, check if the file actually exists
  if (REAL_EXT.test(importPath)) {
    if (existsSync(base)) return importPath; // file exists, keep it
    // File doesn't exist - maybe it was wrongly suffixed from a directory
    // Try stripping the extension to see if it's a directory
    const withoutExt = importPath.replace(REAL_EXT, '');
    const baseWithout = join(dirname(fromFile), withoutExt);
    if (existsSync(join(baseWithout, 'index.js'))) return withoutExt + '/index.js';
    return importPath; // keep as-is, can't resolve
  }

  // No recognized extension - try as a .js file first
  if (existsSync(base + '.js')) return importPath + '.js';
  // Try as a directory index
  if (existsSync(join(base, 'index.js'))) return importPath + '/index.js';
  // Fallback: just add .js
  return importPath + '.js';
}

// Fix all relative imports/exports — resolveImportPath handles both missing and wrong extensions
function fixExtensions(content, filePath) {
  let result = content;
  // Fix static imports/exports: from './foo' or './foo.js' → filesystem-correct path
  result = result.replace(
    /((?:import|export)\s+(?:[^'"]*?\s+from\s+)?)(['"])(\.\.?\/[^'"]+)(\2)/g,
    (match, keyword, q, importPath, q2) => {
      const resolved = resolveImportPath(filePath, importPath);
      if (resolved === importPath) return match;
      return `${keyword}${q}${resolved}${q2}`;
    }
  );
  // Fix dynamic imports: import('./foo') or import('./foo.js') → filesystem-correct path
  result = result.replace(
    /\bimport\((['"])(\.\.?\/[^'"]+)(\1)\)/g,
    (match, q, importPath, q2) => {
      const resolved = resolveImportPath(filePath, importPath);
      if (resolved === importPath) return match;
      return `import(${q}${resolved}${q2})`;
    }
  );
  return result;
}

function patchEsmDir(dir) {
  if (!existsSync(dir)) return 0;
  let count = 0;
  for (const file of walkJs(dir)) {
    const original = readFileSync(file, 'utf-8');
    const fixed = fixExtensions(original, file);
    if (fixed !== original) {
      writeFileSync(file, fixed);
      count++;
    }
  }
  return count;
}

// Fix ESM files that use require() by injecting createRequire shim
function fixRequireInEsm(dir) {
  if (!existsSync(dir)) return 0;
  const CREATE_REQUIRE_SHIM = `import { createRequire as _createRequire } from 'module';\nconst require = _createRequire(import.meta.url);\n`;
  let count = 0;
  for (const file of walkJs(dir)) {
    const content = readFileSync(file, 'utf-8');
    // Only process files that have require() calls but don't already have createRequire
    if (!content.includes('require(') || content.includes('createRequire')) continue;
    writeFileSync(file, CREATE_REQUIRE_SHIM + content);
    count++;
  }
  return count;
}

const NM = resolve(process.cwd(), 'node_modules/@opentelemetry');

// Packages that need to point directly to ESM
const PACKAGES = [
  'api-logs',
  'core',
  'resources',
  'sdk-logs',
  'sdk-metrics',
  'sdk-trace-base',
  'semantic-conventions',
];

for (const pkg of PACKAGES) {
  const pkgJsonPath = resolve(NM, pkg, 'package.json');
  if (!existsSync(pkgJsonPath)) {
    console.log(`  skipping ${pkg} (not installed)`);
    continue;
  }

  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf-8'));
  const esmIndex = './build/esm/index.js';

  // Patch package.json to point directly to ESM (always re-apply to ensure correctness)
  pkgJson.main = esmIndex;
  pkgJson.module = esmIndex;
  pkgJson.type = 'module';
  pkgJson.exports = {
    '.': {
      import: esmIndex,
      module: esmIndex,
      esnext: './build/esnext/index.js',
      types: './build/src/index.d.ts',
      default: esmIndex,
    },
    './build/esm/index.js': esmIndex,
    './build/esm/*.js': './build/esm/*.js',
    './build/src/index.js': './build/src/index.js',
    './build/src/*.js': './build/src/*.js',
  };
  writeFileSync(pkgJsonPath, JSON.stringify(pkgJson, null, 2));
  console.log(`  patched package.json: @opentelemetry/${pkg}`);

  // Always fix missing .js extensions in build/esm/ directory
  const esmDir = resolve(NM, pkg, 'build/esm');
  const fixed = patchEsmDir(esmDir);
  if (fixed > 0) {
    console.log(`  fixed ${fixed} ESM files in @opentelemetry/${pkg}`);
  }

  // Fix CJS/ESM hybrid files that use require() inside build/esm/
  const hybridFixed = fixRequireInEsm(esmDir);
  if (hybridFixed > 0) {
    console.log(`  fixed ${hybridFixed} hybrid require() files in @opentelemetry/${pkg}`);
  }
}

console.log('✅ Done patching @opentelemetry ESM exports');
