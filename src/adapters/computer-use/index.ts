/**
 * Computer Use MCP Adapter
 * 
 * This module provides a compatibility layer for @ant/computer-use-mcp
 * using robotjs as the underlying implementation.
 */

import { EventEmitter } from 'events'

export interface DisplayGeometry {
  x: number
  y: number
  width: number
  height: number
  scaleFactor: number
}

export interface ScreenshotResult {
  data: Buffer
  width: number
  height: number
  format: 'png' | 'jpeg'
}

export interface FrontmostApp {
  bundleId: string
  name: string
  displayName?: string
  path?: string
}

export interface RunningApp {
  bundleId: string
  name: string
  pid: number
  isFrontmost: boolean
}

export interface InstalledApp {
  bundleId: string
  name: string
  path: string
}

export interface ResolvePrepareCaptureResult {
  displays: DisplayGeometry[]
  targetDisplay: number
}

export interface ScreenshotOptions {
  allowedBundleIds?: string[]
  displayId?: number
}

export interface ScreenshotDims {
  width: number
  height: number
  scale: number
  displayId?: number
  originX?: number
  originY?: number
}

export interface AllowedApp {
  bundleId: string
  name: string
}

export interface GrantFlags {
  allowScreenCapture?: boolean
  allowKeyboardInput?: boolean
  allowMouseInput?: boolean
  clipboardRead?: boolean
  clipboardWrite?: boolean
  systemKeyCombos?: boolean
}

export interface ComputerUseSessionContext {
  sessionId: string
  displayId: number
  geometry: DisplayGeometry
  abortController?: AbortController
  setToolJSX?: (element: React.ReactNode) => void
  sendOSNotification?: (title: string, body: string) => void
  requestPermission?: (request: CuPermissionRequest) => Promise<CuPermissionResponse>
  getAllowedApps?: () => AllowedApp[]
  getGrantFlags?: () => GrantFlags
  getUserDeniedBundleIds?: () => string[]
  getSelectedDisplayId?: () => number | undefined
  getDisplayPinnedByModel?: () => boolean
  getDisplayResolvedForApps?: () => string[] | undefined
  getLastScreenshotDims?: () => ScreenshotDims | undefined
  onPermissionRequest?: (req: CuPermissionRequest, signal?: AbortSignal) => Promise<CuPermissionResponse>
  onAllowedAppsChanged?: (apps: AllowedApp[], flags: GrantFlags) => void
  onDisplayPinnedByModel?: (pinned: boolean) => void
  onDisplayResolvedForApps?: (apps: string[]) => void
  onLastScreenshotDims?: (dims: ScreenshotDims) => void
}

export interface ComputerExecutor {
  getDisplays(): Promise<DisplayGeometry[]>
  screenshot(displayId?: number): Promise<ScreenshotResult>
  screenshot(opts?: ScreenshotOptions): Promise<ScreenshotResult>
  getFrontmostApp(): Promise<FrontmostApp | null>
  getRunningApps(): Promise<RunningApp[]>
  getInstalledApps(): Promise<InstalledApp[]>
  mouseMove(x: number, y: number): Promise<void>
  mouseClick(button?: 'left' | 'right' | 'middle'): Promise<void>
  mouseDoubleClick(): Promise<void>
  mouseDown(button?: 'left' | 'right' | 'middle'): Promise<void>
  mouseUp(button?: 'left' | 'right' | 'middle'): Promise<void>
  mouseScroll(direction: 'up' | 'down', amount?: number): Promise<void>
  keyboardType(text: string): Promise<void>
  keyboardTap(key: string, modifiers?: string[]): Promise<void>
  keyboardKeyDown(key: string): Promise<void>
  keyboardKeyUp(key: string): Promise<void>
  getClipboard(): Promise<string>
  setClipboard(text: string): Promise<void>
}

export const API_RESIZE_PARAMS = {
  maxWidth: 1920,
  maxHeight: 1080,
  quality: 0.75,
}

export function targetImageSize(
  width: number,
  height: number,
  params: typeof API_RESIZE_PARAMS
): [number, number] {
  const aspectRatio = width / height
  let newWidth = width
  let newHeight = height

  if (width > params.maxWidth) {
    newWidth = params.maxWidth
    newHeight = newWidth / aspectRatio
  }

  if (newHeight > params.maxHeight) {
    newHeight = params.maxHeight
    newWidth = newHeight * aspectRatio
  }

  return [Math.round(newWidth), Math.round(newHeight)]
}

export type CoordinateMode = 'logical' | 'physical' | 'pixels'

export interface Logger {
  silly(message: string, ...args: unknown[]): void
  debug(message: string, ...args: unknown[]): void
  info(message: string, ...args: unknown[]): void
  warn(message: string, ...args: unknown[]): void
  error(message: string, ...args: unknown[]): void
}

export interface ComputerUseHostAdapter {
  executor: ComputerExecutor
  isDisabled: () => boolean
  logger: Logger
  serverName?: string
}

export interface CuSubGates {
  enabled: boolean
  reason?: string
}

export interface CuPermissionRequest {
  tool: string
  action: string
  params: Record<string, unknown>
}

export interface CuPermissionResponse {
  granted: boolean
  reason?: string
}

export interface CuCallToolResult {
  content: Array<{ type: string; text?: string; data?: string; mimeType?: string }>
  isError?: boolean
}

export const DEFAULT_GRANT_FLAGS = {
  allowScreenCapture: true,
  allowKeyboardInput: true,
  allowMouseInput: true,
}

export interface CuCallToolResultWithTelemetry extends CuCallToolResult {
  telemetry?: {
    error_kind?: string
    [key: string]: unknown
  }
}

export function bindSessionContext(
  executor: ComputerExecutor,
  coordinateMode: CoordinateMode,
  context: ComputerUseSessionContext
): (name: string, args: unknown) => Promise<CuCallToolResultWithTelemetry> {
  return async (name: string, args: unknown): Promise<CuCallToolResultWithTelemetry> => {
    try {
      let result: CuCallToolResult
      
      switch (name) {
        case 'computer_screenshot':
        case 'screenshot': {
          const screenshotResult = await executor.screenshot()
          result = {
            content: [{
              type: 'image',
              data: screenshotResult.data.toString('base64'),
              mimeType: 'image/png',
            }]
          }
          break
        }
        case 'computer_mouse_move':
        case 'mouse_move': {
          const { x, y } = args as { x: number; y: number }
          await executor.mouseMove(x, y)
          result = { content: [{ type: 'text', text: 'Mouse moved' }] }
          break
        }
        case 'computer_mouse_click':
        case 'mouse_click': {
          const { button = 'left' } = args as { button?: 'left' | 'right' | 'middle' }
          await executor.mouseClick(button)
          result = { content: [{ type: 'text', text: 'Mouse clicked' }] }
          break
        }
        case 'computer_keyboard_type':
        case 'keyboard_type': {
          const { text } = args as { text: string }
          await executor.keyboardType(text)
          result = { content: [{ type: 'text', text: 'Text typed' }] }
          break
        }
        default:
          result = { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
      }
      
      return result
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
        telemetry: { error_kind: 'execution_error' }
      }
    }
  }
}

export interface ComputerUseTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface ComputerUseCapabilities {
  screenshotFiltering?: 'native' | 'none'
  platform?: 'darwin' | 'win32' | 'linux'
  screenshot?: boolean
  keyboard?: boolean
  mouse?: boolean
  displayId?: number
}

export function buildComputerUseTools(
  capabilities?: ComputerUseCapabilities,
  coordinateMode?: CoordinateMode,
  installedAppNames?: string[]
): ComputerUseTool[] {
  const tools: ComputerUseTool[] = []
  
  tools.push({
    name: 'computer_screenshot',
    description: 'Take a screenshot of the current display',
    inputSchema: {
      type: 'object',
      properties: {
        displayId: { type: 'number', description: 'Display ID to capture' },
      },
    },
  })

  tools.push({
    name: 'computer_mouse_move',
    description: 'Move the mouse cursor',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['x', 'y'],
    },
  })

  tools.push({
    name: 'computer_mouse_click',
    description: 'Click the mouse',
    inputSchema: {
      type: 'object',
      properties: {
        button: { type: 'string', enum: ['left', 'right', 'middle'], default: 'left' },
      },
    },
  })

  tools.push({
    name: 'computer_keyboard_type',
    description: 'Type text using the keyboard',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
      },
      required: ['text'],
    },
  })

  tools.push({
    name: 'computer_keyboard_key',
    description: 'Press a keyboard key',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        modifiers: { type: 'array', items: { type: 'string' } },
      },
      required: ['key'],
    },
  })

  tools.push({
    name: 'request_access',
    description: 'Request access to control the computer',
    inputSchema: {
      type: 'object',
      properties: {
        appName: { type: 'string' },
        actions: { type: 'array', items: { type: 'string' } },
      },
    },
  })

  return tools
}

export class RobotJSExecutor implements ComputerExecutor {
  private robot: typeof import('robotjs') | null = null

  private async loadRobot(): Promise<typeof import('robotjs')> {
    if (!this.robot) {
      this.robot = await import('robotjs')
    }
    return this.robot
  }

  async getDisplays(): Promise<DisplayGeometry[]> {
    const robot = await this.loadRobot()
    const screenSize = robot.getScreenSize()
    return [{
      x: 0,
      y: 0,
      width: screenSize.width,
      height: screenSize.height,
      scaleFactor: 1,
    }]
  }

  async screenshot(displayIdOrOpts?: number | ScreenshotOptions): Promise<ScreenshotResult> {
    const robot = await this.loadRobot()
    const img = robot.screen.capture()
    return {
      data: Buffer.from(img.image),
      width: img.width,
      height: img.height,
      format: 'png',
    }
  }

  async getFrontmostApp(): Promise<FrontmostApp | null> {
    return null
  }

  async getRunningApps(): Promise<RunningApp[]> {
    return []
  }

  async getInstalledApps(): Promise<InstalledApp[]> {
    return []
  }

  async mouseMove(x: number, y: number): Promise<void> {
    const robot = await this.loadRobot()
    robot.moveMouse(x, y)
  }

  async mouseClick(button: 'left' | 'right' | 'middle' = 'left'): Promise<void> {
    const robot = await this.loadRobot()
    robot.mouseClick(button)
  }

  async mouseDoubleClick(): Promise<void> {
    const robot = await this.loadRobot()
    robot.mouseClick('left', true)
  }

  async mouseDown(button: 'left' | 'right' | 'middle' = 'left'): Promise<void> {
    const robot = await this.loadRobot()
    robot.mouseToggle('down', button)
  }

  async mouseUp(button: 'left' | 'right' | 'middle' = 'left'): Promise<void> {
    const robot = await this.loadRobot()
    robot.mouseToggle('up', button)
  }

  async mouseScroll(direction: 'up' | 'down', amount: number = 1): Promise<void> {
    const robot = await this.loadRobot()
    robot.scrollMouse(direction === 'up' ? -amount : amount, 0)
  }

  async keyboardType(text: string): Promise<void> {
    const robot = await this.loadRobot()
    robot.typeString(text)
  }

  async keyboardTap(key: string, modifiers?: string[]): Promise<void> {
    const robot = await this.loadRobot()
    robot.keyTap(key as string, modifiers as string[])
  }

  async keyboardKeyDown(key: string): Promise<void> {
    const robot = await this.loadRobot()
    robot.keyToggle(key, 'down')
  }

  async keyboardKeyUp(key: string): Promise<void> {
    const robot = await this.loadRobot()
    robot.keyToggle(key, 'up')
  }

  async getClipboard(): Promise<string> {
    const { execFileNoThrow } = await import('../../utils/execFileNoThrow.js')
    const { stdout } = await execFileNoThrow('pbpaste', [])
    return stdout
  }

  async setClipboard(text: string): Promise<void> {
    const { execFileNoThrow } = await import('../../utils/execFileNoThrow.js')
    await execFileNoThrow('pbcopy', [], { input: text })
  }
}

export function createComputerExecutor(): ComputerExecutor {
  return new RobotJSExecutor()
}

export interface McpServer {
  name: string
  version: string
  connect: (transport: unknown) => Promise<void>
  close: () => Promise<void>
  setRequestHandler: (schema: unknown, handler: () => Promise<unknown>) => void
}

export function createComputerUseMcpServer(
  adapter?: { executor?: ComputerExecutor; isDisabled?: () => boolean },
  coordinateMode?: CoordinateMode
): McpServer {
  return {
    name: 'computer-use',
    version: '1.0.0',
    connect: async () => {},
    close: async () => {},
    setRequestHandler: (_schema: unknown, _handler: () => Promise<unknown>) => {},
  }
}

export function getSentinelCategory(bundleId: string): string | null {
  return null
}

export default {
  RobotJSExecutor,
  buildComputerUseTools,
  createComputerExecutor,
  targetImageSize,
  API_RESIZE_PARAMS,
  bindSessionContext,
  getSentinelCategory,
  DEFAULT_GRANT_FLAGS,
}
