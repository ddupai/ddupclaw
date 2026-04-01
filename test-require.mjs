import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const hljs = require('highlight.js');
console.log(typeof hljs.highlight);
