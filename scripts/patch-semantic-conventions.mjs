#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const packageJsonPath = resolve(
  process.cwd(),
  'node_modules/@opentelemetry/semantic-conventions/package.json'
);

const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));

// Add exports for all build paths (import/default must point to ESM for Node.js ESM resolution)
packageJson.exports = {
  ".": {
    "import": "./build/esm/index.js",
    "esnext": "./build/esnext/index.js",
    "module": "./build/esm/index.js",
    "types": "./build/src/index.d.ts",
    "default": "./build/esm/index.js"
  },
  "./build/esm/index.js": "./build/esm/index.js",
  "./build/esm/*.js": "./build/esm/*.js",
  "./build/src/index.js": "./build/src/index.js",
  "./build/src/*.js": "./build/src/*.js"
};

writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));

console.log('✅ Patched @opentelemetry/semantic-conventions package.json exports');
