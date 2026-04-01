/**
 * Sandbox Runtime Adapter
 * 
 * This module provides a compatibility layer for @anthropic-ai/sandbox-runtime
 * using isolated-vm as the underlying sandbox implementation.
 */

import ivm from 'isolated-vm'
import { EventEmitter } from 'events'
import { z } from 'zod'
import { spawn } from 'child_process'
import { platform } from 'os'

export type NetworkHostPattern = string | RegExp | { host: string; port?: number }

export interface NetworkRestrictionConfig {
  allow?: NetworkHostPattern[]
  deny?: NetworkHostPattern[]
  allowedDomains?: string[]
}

export interface FsReadRestrictionConfig {
  allow?: string[]
  deny?: string[]
}

export interface FsWriteRestrictionConfig {
  allow?: string[]
  deny?: string[]
}

export interface IgnoreViolationsConfig {
  read?: boolean
  write?: boolean
  network?: boolean
}

export interface SandboxRuntimeConfig {
  filesystem?: {
    allowRead?: string[]
    denyRead?: string[]
    allowWrite?: string[]
    denyWrite?: string[]
  }
  network?: {
    allow?: NetworkHostPattern[]
    deny?: NetworkHostPattern[]
    allowedDomains?: string[]
    deniedDomains?: string[]
  }
  timeout?: number
  memoryLimit?: number
  allowUnixSockets?: boolean
  allowLocalBinding?: boolean
}

export const SandboxRuntimeConfigSchema = z.object({
  filesystem: z.object({
    allowRead: z.array(z.string()).optional(),
    denyRead: z.array(z.string()).optional(),
    allowWrite: z.array(z.string()).optional(),
    denyWrite: z.array(z.string()).optional(),
  }).optional(),
  network: z.object({
    allow: z.array(z.union([z.string(), z.instanceof(RegExp), z.object({
      host: z.string(),
      port: z.number().optional(),
    })])).optional(),
    deny: z.array(z.union([z.string(), z.instanceof(RegExp), z.object({
      host: z.string(),
      port: z.number().optional(),
    })])).optional(),
    allowedDomains: z.array(z.string()).optional(),
    deniedDomains: z.array(z.string()).optional(),
  }).optional(),
  timeout: z.number().optional(),
  memoryLimit: z.number().optional(),
  allowUnixSockets: z.boolean().optional(),
  allowLocalBinding: z.boolean().optional(),
})

export interface SandboxViolationEvent {
  type: 'read' | 'write' | 'network'
  path?: string
  domain?: string
  timestamp: Date
  blocked: boolean
}

export type SandboxAskCallback = (
  message: string,
  options?: { default?: string }
) => Promise<string | undefined>

export interface SandboxDependencyCheck {
  errors: Array<{ type: string; message: string }>
  warnings: Array<{ type: string; message: string }>
}

export interface SandboxFsConfig {
  allowRead: string[]
  denyRead: string[]
  allowWrite: string[]
  denyWrite: string[]
}

export interface CheckDependenciesOptions {
  command?: string
  args?: string[]
}

export class SandboxViolationStore extends EventEmitter {
  private violations: SandboxViolationEvent[] = []

  addViolation(event: SandboxViolationEvent): void {
    this.violations.push(event)
    this.emit('violation', event)
  }

  getViolations(): SandboxViolationEvent[] {
    return [...this.violations]
  }

  clear(): void {
    this.violations = []
  }
}

export class SandboxManager {
  private config: SandboxRuntimeConfig
  private violationStore: SandboxViolationStore
  private isolate: ivm.Isolate | null = null
  private static instance: SandboxManager | null = null

  constructor(config: SandboxRuntimeConfig = {}) {
    this.config = config
    this.violationStore = new SandboxViolationStore()
  }

  async initialize(): Promise<void> {
    const memoryLimit = this.config.memoryLimit || 128
    this.isolate = new ivm.Isolate({ memoryLimit })
  }

  async execute<T = unknown>(
    code: string,
    context: Record<string, unknown> = {}
  ): Promise<T> {
    if (!this.isolate) {
      await this.initialize()
    }

    const isolate = this.isolate!
    const ctx = await isolate.createContext()

    const jail = ctx.global
    await jail.set('global', jail.derefInto())
    
    for (const [key, value] of Object.entries(context)) {
      await jail.set(key, typeof value === 'function' 
        ? new ivm.Callback(value as (...args: unknown[]) => unknown)
        : value
      )
    }

    const script = await isolate.compileScript(code)
    const result = await script.run(ctx, {
      timeout: this.config.timeout || 5000,
    })

    return result as T
  }

  async executeFile(filePath: string): Promise<unknown> {
    const fs = await import('fs/promises')
    const code = await fs.readFile(filePath, 'utf-8')
    return this.execute(code)
  }

  getViolationStore(): SandboxViolationStore {
    return this.violationStore
  }

  getConfig(): SandboxRuntimeConfig {
    return { ...this.config }
  }

  updateConfig(newConfig: Partial<SandboxRuntimeConfig>): void {
    this.config = { ...this.config, ...newConfig }
  }

  async dispose(): Promise<void> {
    if (this.isolate) {
      this.isolate.dispose()
      this.isolate = null
    }
  }

  static checkDependencies(options?: CheckDependenciesOptions): SandboxDependencyCheck {
    const errors: Array<{ type: string; message: string }> = []
    const warnings: Array<{ type: string; message: string }> = []

    if (options?.command) {
      try {
        const result = spawn(options.command, options.args || [], { stdio: 'ignore' })
        result.on('error', () => {
          errors.push({ type: 'command', message: `${options.command} not found` })
        })
      } catch {
        warnings.push({ type: 'command', message: `Could not verify ${options.command}` })
      }
    }

    return { errors, warnings }
  }

  static isSupportedPlatform(): boolean {
    const currentPlatform = platform()
    return currentPlatform === 'darwin' || currentPlatform === 'linux'
  }

  static async wrapWithSandbox<T>(
    fn: () => Promise<T>,
    config?: SandboxRuntimeConfig
  ): Promise<T> {
    const manager = new SandboxManager(config)
    try {
      await manager.initialize()
      return await fn()
    } finally {
      await manager.dispose()
    }
  }

  static getFsReadConfig(config: SandboxRuntimeConfig): SandboxFsConfig {
    return {
      allowRead: config.filesystem?.allowRead || [],
      denyRead: config.filesystem?.denyRead || [],
      allowWrite: [],
      denyWrite: [],
    }
  }

  static getFsWriteConfig(config: SandboxRuntimeConfig): SandboxFsConfig {
    return {
      allowRead: [],
      denyRead: [],
      allowWrite: config.filesystem?.allowWrite || [],
      denyWrite: config.filesystem?.denyWrite || [],
    }
  }

  static getNetworkRestrictionConfig(config: SandboxRuntimeConfig): NetworkRestrictionConfig {
    return {
      allow: config.network?.allow || [],
      deny: config.network?.deny || [],
      allowedDomains: config.network?.allowedDomains || [],
    }
  }

  static getIgnoreViolations(config: SandboxRuntimeConfig): IgnoreViolationsConfig {
    return {
      read: false,
      write: false,
      network: false,
    }
  }

  static getAllowUnixSockets(config: SandboxRuntimeConfig): boolean {
    return config.allowUnixSockets ?? false
  }

  static getAllowLocalBinding(config: SandboxRuntimeConfig): boolean {
    return config.allowLocalBinding ?? false
  }

  static reset(): void {
    if (SandboxManager.instance) {
      SandboxManager.instance.dispose()
      SandboxManager.instance = null
    }
  }

  // Static singleton methods used by sandbox-adapter.ts
  static async initialize(
    _config?: SandboxRuntimeConfig,
    callback?: () => Promise<void>,
  ): Promise<void> {
    if (callback) await callback()
  }

  static updateConfig(_config: Partial<SandboxRuntimeConfig>): void {
    // no-op in stub
  }

  static getEnableWeakerNestedSandbox(_config: SandboxRuntimeConfig): boolean {
    return false
  }

  static getProxyPort(_config: SandboxRuntimeConfig): number | undefined {
    return undefined
  }

  static getSocksProxyPort(_config: SandboxRuntimeConfig): number | undefined {
    return undefined
  }

  static getLinuxHttpSocketPath(_config: SandboxRuntimeConfig): string | undefined {
    return undefined
  }

  static getLinuxSocksSocketPath(_config: SandboxRuntimeConfig): string | undefined {
    return undefined
  }

  static async waitForNetworkInitialization(): Promise<boolean> {
    return true
  }

  static getSandboxViolationStore(): SandboxViolationStore {
    return new SandboxViolationStore()
  }

  static annotateStderrWithSandboxFailures(
    _command: string,
    stderr: string,
  ): string {
    return stderr
  }

  static cleanupAfterCommand(): void {
    // no-op in stub
  }
}

export function createSandbox(config?: SandboxRuntimeConfig): SandboxManager {
  return new SandboxManager(config)
}

export default {
  SandboxManager,
  SandboxViolationStore,
  SandboxRuntimeConfigSchema,
  createSandbox,
}
