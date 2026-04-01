/**
 * Claude Agent SDK Adapter
 * 
 * This module provides a compatibility layer for @anthropic-ai/claude-agent-sdk
 * using @anthropic-ai/sdk as the underlying implementation.
 */

import Anthropic from '@anthropic-ai/sdk'

export type PermissionMode = 'auto' | 'ask' | 'deny' | 'yolo'

export interface AgentConfig {
  model?: string
  maxTokens?: number
  temperature?: number
  systemPrompt?: string
  permissionMode?: PermissionMode
}

export interface AgentMessage {
  role: 'user' | 'assistant'
  content: string | Anthropic.ContentBlock[]
}

export interface AgentTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  handler: (input: unknown) => Promise<unknown>
}

export interface AgentResult {
  message: AgentMessage
  usage?: {
    inputTokens: number
    outputTokens: number
  }
  stopReason?: string
}

export interface AgentOptions {
  messages: AgentMessage[]
  tools?: AgentTool[]
  config?: AgentConfig
}

export class ClaudeAgent {
  private client: Anthropic
  private config: AgentConfig

  constructor(config: AgentConfig = {}) {
    this.config = config
    this.client = new Anthropic()
  }

  async run(options: AgentOptions): Promise<AgentResult> {
    const response = await this.client.messages.create({
      model: this.config.model || 'claude-sonnet-4-20250514',
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature,
      system: this.config.systemPrompt,
      messages: options.messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      tools: options.tools?.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
      })),
    })

    return {
      message: {
        role: 'assistant',
        content: response.content,
      },
      usage: {
        inputTokens: response.usage?.input_tokens ?? 0,
        outputTokens: response.usage?.output_tokens ?? 0,
      },
      stopReason: response.stop_reason,
    }
  }

  async *stream(options: AgentOptions): AsyncGenerator<AgentResult> {
    const stream = this.client.messages.stream({
      model: this.config.model || 'claude-sonnet-4-20250514',
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature,
      system: this.config.systemPrompt,
      messages: options.messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      tools: options.tools?.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
      })),
    })

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && 'text' in event.delta) {
        yield {
          message: {
            role: 'assistant',
            content: event.delta.text,
          },
        }
      }
    }

    const finalMessage = await stream.finalMessage()
    yield {
      message: {
        role: 'assistant',
        content: finalMessage.content,
      },
      usage: {
        inputTokens: finalMessage.usage?.input_tokens ?? 0,
        outputTokens: finalMessage.usage?.output_tokens ?? 0,
      },
      stopReason: finalMessage.stop_reason,
    }
  }
}

export function createAgent(config?: AgentConfig): ClaudeAgent {
  return new ClaudeAgent(config)
}

export default {
  ClaudeAgent,
  createAgent,
  PermissionMode: ['auto', 'ask', 'deny', 'yolo'] as const,
}
