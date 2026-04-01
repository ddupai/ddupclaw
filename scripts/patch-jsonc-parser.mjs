#!/usr/bin/env node
/**
 * patch-jsonc-parser.mjs — Fix jsonc-parser exports so named ESM exports work
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const pkgPath = resolve(process.cwd(), 'node_modules/jsonc-parser/package.json');
const pkgJson = JSON.parse(readFileSync(pkgPath, 'utf-8'));

// Point exports directly to the real ESM files (not the CJS wrapper)
pkgJson.main = './lib/esm/main.js';
pkgJson.module = './lib/esm/main.js';
pkgJson.exports = {
  '.': './lib/esm/main.js',
  './lib/esm/main.js': './lib/esm/main.js',
};

writeFileSync(pkgPath, JSON.stringify(pkgJson, null, 2));
console.log('✅ Patched jsonc-parser package.json exports');
