/**
 * MCPB Adapter
 * 
 * This module provides a compatibility layer for @anthropic-ai/mcpb
 * using zod for schema validation.
 */

import { z } from 'zod'

export interface McpbUserConfigurationOption {
  type: 'string' | 'number' | 'boolean' | 'array' | 'file' | 'directory'
  title: string
  description?: string
  default?: string | number | boolean | string[]
  required?: boolean
  options?: Array<{ value: string; title: string }>
  validation?: {
    pattern?: string
    minLength?: number
    maxLength?: number
    minimum?: number
    maximum?: number
  }
  sensitive?: boolean
  multiple?: boolean
  min?: number
  max?: number
}

export interface McpbManifestDxt {
  version: string
  name: string
  description?: string
  vendor?: {
    name: string
    url?: string
  }
  homepage?: string
  repository?: {
    type: string
    url: string
  }
  keywords?: string[]
  license?: string
  icons?: {
    [size: string]: string
  }
}

export interface McpbManifestMcpServers {
  [serverName: string]: {
    command: string
    args?: string[]
    env?: Record<string, string>
    cwd?: string
    enabled?: boolean
    description?: string
    capabilities?: {
      tools?: boolean
      resources?: boolean
      prompts?: boolean
    }
  }
}

export interface McpbManifest {
  dxt_version?: string
  name: string
  version: string
  description?: string
  long_description?: string
  author?: {
    name: string
    url?: string
    email?: string
  }
  vendor?: {
    name: string
    url?: string
  }
  homepage?: string
  repository?: {
    type: string
    url: string
  }
  keywords?: string[]
  license?: string
  icons?: {
    [size: string]: string
  }
  mcp_servers: McpbManifestMcpServers
  user_config?: Record<string, McpbUserConfigurationOption>
  tools?: Array<{
    name: string
    description: string
    inputSchema: Record<string, unknown>
  }>
  compatibility?: {
    platforms?: string[]
    claude_desktop_version?: string
  }
}

const McpbUserConfigurationOptionSchemaInternal = z.object({
  type: z.enum(['string', 'number', 'boolean', 'array']),
  title: z.string(),
  description: z.string().optional(),
  default: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.string()),
  ]).optional(),
  required: z.boolean().optional(),
  options: z.array(z.object({
    value: z.string(),
    title: z.string(),
  })).optional(),
  validation: z.object({
    pattern: z.string().optional(),
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    minimum: z.number().optional(),
    maximum: z.number().optional(),
  }).optional(),
})

const McpbManifestSchemaInternal = z.object({
  dxt_version: z.string(),
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  long_description: z.string().optional(),
  vendor: z.object({
    name: z.string(),
    url: z.string().optional(),
  }).optional(),
  homepage: z.string().optional(),
  repository: z.object({
    type: z.string(),
    url: z.string(),
  }).optional(),
  keywords: z.array(z.string()).optional(),
  license: z.string().optional(),
  icons: z.record(z.string()).optional(),
  mcp_servers: z.record(z.object({
    command: z.string(),
    args: z.array(z.string()).optional(),
    env: z.record(z.string()).optional(),
    cwd: z.string().optional(),
    enabled: z.boolean().optional(),
    description: z.string().optional(),
    capabilities: z.object({
      tools: z.boolean().optional(),
      resources: z.boolean().optional(),
      prompts: z.boolean().optional(),
    }).optional(),
  })),
  user_config: z.record(McpbUserConfigurationOptionSchemaInternal).optional(),
  tools: z.array(z.object({
    name: z.string(),
    description: z.string(),
    inputSchema: z.record(z.unknown()),
  })).optional(),
  compatibility: z.object({
    platforms: z.array(z.string()).optional(),
    claude_desktop_version: z.string().optional(),
  }).optional(),
})

export const McpbManifestSchema = McpbManifestSchemaInternal
export const McpbUserConfigurationOptionSchema = McpbUserConfigurationOptionSchemaInternal

export function validateManifest(manifest: unknown): McpbManifest {
  const result = McpbManifestSchema.safeParse(manifest)
  if (!result.success) {
    throw new Error(`Invalid MCPB manifest: ${result.error.message}`)
  }
  return result.data as McpbManifest
}

export function createManifest(config: Partial<McpbManifest>): McpbManifest {
  return {
    dxt_version: config.dxt_version || '1.0.0',
    name: config.name || 'unnamed',
    version: config.version || '1.0.0',
    description: config.description,
    mcp_servers: config.mcp_servers || {},
    ...config,
  }
}

export default {
  McpbManifestSchema,
  McpbUserConfigurationOptionSchema,
  validateManifest,
  createManifest,
}
