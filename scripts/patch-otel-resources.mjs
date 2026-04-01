#!/usr/bin/env node
/**
 * patch-otel-resources.mjs — Fix missing .js extensions in dynamic imports in @opentelemetry/resources ESM files
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const filePath = resolve(
  process.cwd(),
  'node_modules/@opentelemetry/resources/build/esm/detectors/platform/node/machine-id/getMachineId.js'
);

let content = readFileSync(filePath, 'utf-8');
const original = content;

// Fix dynamic imports missing .js extension
content = content.replace(/import\('\.\/getMachineId-darwin'\)/g, "import('./getMachineId-darwin.js')");
content = content.replace(/import\('\.\/getMachineId-linux'\)/g, "import('./getMachineId-linux.js')");
content = content.replace(/import\('\.\/getMachineId-bsd'\)/g, "import('./getMachineId-bsd.js')");
content = content.replace(/import\('\.\/getMachineId-win'\)/g, "import('./getMachineId-win.js')");
content = content.replace(/import\('\.\/getMachineId-unsupported'\)/g, "import('./getMachineId-unsupported.js')");

if (content !== original) {
  writeFileSync(filePath, content);
  console.log('✅ Patched @opentelemetry/resources getMachineId.js dynamic imports');
} else {
  console.log('ℹ️  @opentelemetry/resources getMachineId.js already patched or not matching');
}
