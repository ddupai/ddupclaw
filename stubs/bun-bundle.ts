// Stub for bun:bundle — not available outside Bun runtime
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
