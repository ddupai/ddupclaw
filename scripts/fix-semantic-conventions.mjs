#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'fs';
import { glob } from 'glob';

const files = await glob('src/**/*.ts');

let replacedCount = 0;

for (const file of files) {
  let content = readFileSync(file, 'utf-8');
  const originalContent = content;

  // Replace @opentelemetry/semantic-conventions imports with our adapter
  content = content.replace(
    /from ['"]@opentelemetry\/semantic-conventions['"]/g,
    "from 'src/adapters/opentelemetry/semantic-conventions.js'"
  );

  if (content !== originalContent) {
    writeFileSync(file, content);
    console.log(`Updated: ${file}`);
    replacedCount++;
  }
}

console.log(`\nReplaced imports in ${replacedCount} files`);
