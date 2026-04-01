const fs = require('fs');
const content = fs.readFileSync('src/screens/REPL.tsx', 'utf8');
const patched = content.replace('const isRemoteSession = !!remoteSessionConfig;', 'const isRemoteSession = !!remoteSessionConfig;\n  useTaskPoller();\n');
fs.writeFileSync('src/screens/REPL.tsx', patched);
