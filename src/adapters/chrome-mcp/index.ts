export interface BrowserTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export const BROWSER_TOOLS: BrowserTool[] = [
  {
    name: 'browser_navigate',
    description: 'Navigate to a URL in Chrome',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to navigate to' },
      },
      required: ['url'],
    },
  },
  {
    name: 'browser_click',
    description: 'Click on an element in Chrome',
    inputSchema: {
      type: 'object',
      properties: {
        selector: { type: 'string', description: 'CSS selector for the element' },
      },
      required: ['selector'],
    },
  },
  {
    name: 'browser_type',
    description: 'Type text into an input field in Chrome',
    inputSchema: {
      type: 'object',
      properties: {
        selector: { type: 'string', description: 'CSS selector for the input' },
        text: { type: 'string', description: 'Text to type' },
      },
      required: ['selector', 'text'],
    },
  },
  {
    name: 'browser_screenshot',
    description: 'Take a screenshot of the current page',
    inputSchema: {
      type: 'object',
      properties: {
        fullPage: { type: 'boolean', description: 'Capture full page' },
      },
    },
  },
  {
    name: 'browser_evaluate',
    description: 'Execute JavaScript in the browser',
    inputSchema: {
      type: 'object',
      properties: {
        script: { type: 'string', description: 'JavaScript code to execute' },
      },
      required: ['script'],
    },
  },
  {
    name: 'browser_get_content',
    description: 'Get the text content of the current page',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'browser_wait',
    description: 'Wait for an element to appear',
    inputSchema: {
      type: 'object',
      properties: {
        selector: { type: 'string', description: 'CSS selector to wait for' },
        timeout: { type: 'number', description: 'Timeout in milliseconds' },
      },
      required: ['selector'],
    },
  },
]

export interface Logger {
  silly(message: string, ...args: unknown[]): void
  debug(message: string, ...args: unknown[]): void
  info(message: string, ...args: unknown[]): void
  warn(message: string, ...args: unknown[]): void
  error(message: string, ...args: unknown[]): void
}

export type PermissionMode = 'ask' | 'allow' | 'deny' | 'skip_all_permission_checks' | 'follow_a_plan'

export interface ClaudeForChromeContext {
  sessionId?: string
  permissionMode?: PermissionMode
  headless?: boolean
  logger?: Logger
  trackEvent?: (eventName: string, metadata?: Record<string, unknown>) => void
}

export interface ChromeMcpServerOptions {
  logger?: Logger
  permissionMode?: PermissionMode
  headless?: boolean
}

export interface McpServer {
  name: string
  version: string
  connect: (transport: unknown) => Promise<void>
  close: () => Promise<void>
  setRequestHandler: (schema: unknown, handler: () => Promise<unknown>) => void
}

export function createClaudeForChromeMcpServer(options?: ChromeMcpServerOptions): McpServer {
  return {
    name: 'claude-for-chrome',
    version: '1.0.0',
    connect: async () => {
      options?.logger?.info('Chrome MCP server connected (stub)')
    },
    close: async () => {
      options?.logger?.info('Chrome MCP server closed (stub)')
    },
    setRequestHandler: (_schema: unknown, _handler: () => Promise<unknown>) => {},
  }
}

export function buildBrowserTools(): BrowserTool[] {
  return BROWSER_TOOLS
}

export default {
  BROWSER_TOOLS,
  createClaudeForChromeMcpServer,
  buildBrowserTools,
}
