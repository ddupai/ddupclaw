import chroma from 'chroma-js'

export interface SyntaxTheme {
  name: string
  type: 'light' | 'dark'
  colors: Record<string, string>
  tokenColors: Array<{
    name?: string
    scope: string | string[]
    settings: {
      foreground?: string
      background?: string
      fontStyle?: string
    }
  }>
}

export interface ColorDiffOptions {
  oldText: string
  newText: string
  oldPath?: string
  newPath?: string
  language?: string
}

export interface ColorDiffResult {
  html: string
  hasChanges: boolean
}

export interface ColorFileOptions {
  content: string
  path?: string
  language?: string
}

export interface ColorFileResult {
  html: string
}

const DEFAULT_THEMES: Record<string, SyntaxTheme> = {
  dark: {
    name: 'dark',
    type: 'dark',
    colors: {
      'editor.background': '#1e1e1e',
      'editor.foreground': '#d4d4d4',
      'editorLineNumber.foreground': '#858585',
      'editor.selectionBackground': '#264f78',
    },
    tokenColors: [
      {
        scope: 'comment',
        settings: { foreground: '#6a9955' },
      },
      {
        scope: 'keyword',
        settings: { foreground: '#569cd6' },
      },
      {
        scope: 'string',
        settings: { foreground: '#ce9178' },
      },
      {
        scope: 'number',
        settings: { foreground: '#b5cea8' },
      },
      {
        scope: 'function',
        settings: { foreground: '#dcdcaa' },
      },
      {
        scope: 'variable',
        settings: { foreground: '#9cdcfe' },
      },
    ],
  },
  light: {
    name: 'light',
    type: 'light',
    colors: {
      'editor.background': '#ffffff',
      'editor.foreground': '#333333',
      'editorLineNumber.foreground': '#999999',
      'editor.selectionBackground': '#add6ff',
    },
    tokenColors: [
      {
        scope: 'comment',
        settings: { foreground: '#6a9955' },
      },
      {
        scope: 'keyword',
        settings: { foreground: '#0000ff' },
      },
      {
        scope: 'string',
        settings: { foreground: '#a31515' },
      },
      {
        scope: 'number',
        settings: { foreground: '#098658' },
      },
      {
        scope: 'function',
        settings: { foreground: '#795e26' },
      },
      {
        scope: 'variable',
        settings: { foreground: '#001080' },
      },
    ],
  },
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function getLanguageColor(language: string): Record<string, { pattern: RegExp; color: string }> {
  const patterns: Record<string, { pattern: RegExp; color: string }> = {
    keyword: {
      pattern: /\b(const|let|var|function|return|if|else|for|while|class|import|export|from|default|async|await|try|catch|throw|new|typeof|instanceof)\b/g,
      color: '#569cd6',
    },
    string: {
      pattern: /(["'`])(?:(?!\1)[^\\]|\\.)*\1/g,
      color: '#ce9178',
    },
    number: {
      pattern: /\b(\d+\.?\d*)\b/g,
      color: '#b5cea8',
    },
    comment: {
      pattern: /(\/\/.*$|\/\*[\s\S]*?\*\/)/gm,
      color: '#6a9955',
    },
    function: {
      pattern: /\b([a-zA-Z_]\w*)\s*(?=\()/g,
      color: '#dcdcaa',
    },
  }
  return patterns
}

function highlightCode(content: string, language?: string): string {
  let result = escapeHtml(content)
  const patterns = getLanguageColor(language || 'typescript')

  const replacements: Array<{ start: number; end: number; replacement: string }> = []

  for (const [type, config] of Object.entries(patterns)) {
    let match
    while ((match = config.pattern.exec(content)) !== null) {
      const start = match.index
      const end = start + match[0].length
      const escapedMatch = escapeHtml(match[0])
      const replacement = `<span style="color:${config.color}">${escapedMatch}</span>`
      replacements.push({ start, end, replacement })
    }
  }

  replacements.sort((a, b) => b.start - a.start)

  for (const { start, end, replacement } of replacements) {
    const before = result.substring(0, start)
    const after = result.substring(end)
    result = before + replacement + after
  }

  return result
}

export class ColorDiff {
  private theme: SyntaxTheme

  constructor(theme?: SyntaxTheme) {
    this.theme = theme || DEFAULT_THEMES.dark
  }

  diff(options: ColorDiffOptions): ColorDiffResult {
    const oldLines = options.oldText.split('\n')
    const newLines = options.newText.split('\n')

    const htmlLines: string[] = []
    let hasChanges = false

    const maxLines = Math.max(oldLines.length, newLines.length)

    for (let i = 0; i < maxLines; i++) {
      const oldLine = oldLines[i]
      const newLine = newLines[i]

      if (oldLine === undefined) {
        hasChanges = true
        const highlighted = highlightCode(newLine!, options.language)
        htmlLines.push(
          `<div class="line added" style="background-color: rgba(0,255,0,0.1)"><span class="line-number">${i + 1}</span><span class="content">+ ${highlighted}</span></div>`
        )
      } else if (newLine === undefined) {
        hasChanges = true
        const highlighted = highlightCode(oldLine, options.language)
        htmlLines.push(
          `<div class="line removed" style="background-color: rgba(255,0,0,0.1)"><span class="line-number">${i + 1}</span><span class="content">- ${highlighted}</span></div>`
        )
      } else if (oldLine !== newLine) {
        hasChanges = true
        const oldHighlighted = highlightCode(oldLine, options.language)
        const newHighlighted = highlightCode(newLine, options.language)
        htmlLines.push(
          `<div class="line removed" style="background-color: rgba(255,0,0,0.1)"><span class="line-number">${i + 1}</span><span class="content">- ${oldHighlighted}</span></div>`
        )
        htmlLines.push(
          `<div class="line added" style="background-color: rgba(0,255,0,0.1)"><span class="line-number">${i + 1}</span><span class="content">+ ${newHighlighted}</span></div>`
        )
      } else {
        const highlighted = highlightCode(oldLine, options.language)
        htmlLines.push(
          `<div class="line unchanged"><span class="line-number">${i + 1}</span><span class="content">  ${highlighted}</span></div>`
        )
      }
    }

    const bg = this.theme.colors['editor.background'] || '#1e1e1e'
    const fg = this.theme.colors['editor.foreground'] || '#d4d4d4'

    const html = `<div class="color-diff" style="background-color:${bg};color:${fg};font-family:monospace;white-space:pre-wrap">${htmlLines.join('\n')}</div>`

    return { html, hasChanges }
  }
}

function hexToAnsi(hex: string): string {
  try {
    const [r, g, b] = chroma(hex).rgb()
    return `\x1b[38;2;${Math.round(r)};${Math.round(g)};${Math.round(b)}m`
  } catch {
    return ''
  }
}

function highlightLineAnsi(
  content: string,
  language: string,
  theme: SyntaxTheme,
  dim: boolean,
  defaultFg: string,
  reset: string,
): string {
  const patterns = getLanguageColor(language)
  const dimCode = dim ? '\x1b[2m' : ''
  const replacements: Array<{ start: number; end: number; color: string }> = []

  for (const [, config] of Object.entries(patterns)) {
    const re = new RegExp(config.pattern.source, config.pattern.flags)
    let match: RegExpExecArray | null
    while ((match = re.exec(content)) !== null) {
      const start = match.index
      const end = start + match[0].length
      if (!replacements.some(r => start < r.end && end > r.start)) {
        replacements.push({ start, end, color: config.color })
      }
    }
  }

  replacements.sort((a, b) => a.start - b.start)

  let result = dimCode + defaultFg
  let pos = 0
  for (const { start, end, color } of replacements) {
    if (start > pos) {
      result += content.slice(pos, start)
    }
    result += hexToAnsi(color) + content.slice(start, end) + defaultFg
    pos = end
  }
  if (pos < content.length) {
    result += content.slice(pos)
  }
  result += reset
  return result
}

export class ColorFile {
  private code: string
  private filePath: string

  constructor(code: string, filePath: string) {
    this.code = code
    this.filePath = filePath
  }

  render(theme: string, _width: number, dim: boolean): string[] {
    const isDark = !theme.toLowerCase().includes('light')
    const syntaxTheme = DEFAULT_THEMES[isDark ? 'dark' : 'light']
    const ext = this.filePath.split('.').pop() ?? ''
    const lines = this.code.split('\n')
    const maxDigits = lines.length.toString().length
    const reset = '\x1b[0m'
    const fgAnsi = hexToAnsi(syntaxTheme.colors['editor.foreground'] ?? '#d4d4d4')
    const lineNumAnsi = hexToAnsi(syntaxTheme.colors['editorLineNumber.foreground'] ?? '#858585')
    const dimCode = dim ? '\x1b[2m' : ''

    return lines.map((line, i) => {
      const lineNum = (i + 1).toString().padStart(maxDigits)
      const gutter = `${lineNumAnsi}${dimCode} ${lineNum} ${reset}`
      const highlighted = highlightLineAnsi(line, ext, syntaxTheme, dim, fgAnsi, reset)
      return gutter + highlighted
    })
  }
}

export function getSyntaxTheme(themeName: string): SyntaxTheme | null {
  const normalized = themeName.toLowerCase()
  if (DEFAULT_THEMES[normalized]) {
    return DEFAULT_THEMES[normalized]
  }

  if (normalized.includes('dark')) {
    return DEFAULT_THEMES.dark
  }

  if (normalized.includes('light')) {
    return DEFAULT_THEMES.light
  }

  return DEFAULT_THEMES.dark
}

export function blendColors(color1: string, color2: string, ratio: number): string {
  try {
    return chroma.mix(color1, color2, ratio).hex()
  } catch {
    return color1
  }
}

export function contrastRatio(color1: string, color2: string): number {
  try {
    return chroma.contrast(color1, color2)
  } catch {
    return 1
  }
}

export function isLightColor(color: string): boolean {
  try {
    return chroma(color).luminance() > 0.5
  } catch {
    return false
  }
}

export function darken(color: string, amount: number = 0.5): string {
  try {
    return chroma(color).darken(amount).hex()
  } catch {
    return color
  }
}

export function lighten(color: string, amount: number = 0.5): string {
  try {
    return chroma(color).brighten(amount).hex()
  } catch {
    return color
  }
}
