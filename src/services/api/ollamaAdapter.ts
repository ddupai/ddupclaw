/**
 * Ollama adapter: converts between Anthropic Messages API and OpenAI Chat Completions API.
 * Supports both streaming and non-streaming responses, including tool calls.
 *
 * Environment variables:
 *   CLAUDE_CODE_USE_OLLAMA=1    Enable Ollama mode
 *   OLLAMA_BASE_URL              Ollama server URL (default: http://localhost:11434)
 */

export const OLLAMA_BASE_URL: string =
  (process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434').replace(/\/$/, '')

// ─── Type definitions ────────────────────────────────────────────────────────

type AnthropicContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; tool_use_id: string; content: string | AnthropicContentBlock[] }
  | { type: string; [key: string]: unknown }

interface AnthropicRequest {
  model: string
  messages: Array<{ role: 'user' | 'assistant'; content: string | AnthropicContentBlock[] }>
  system?: string | AnthropicContentBlock[]
  max_tokens: number
  temperature?: number
  top_p?: number
  stream?: boolean
  tools?: Array<{ name: string; description?: string; input_schema: unknown }>
  tool_choice?: unknown
  stop_sequences?: string[]
}

interface OpenAIToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

interface OpenAIStreamDelta {
  content?: string | null
  role?: string
  tool_calls?: Array<{
    index: number
    id?: string
    function?: { name?: string; arguments?: string }
  }>
}

interface OpenAIStreamChunk {
  id?: string
  choices?: Array<{ delta: OpenAIStreamDelta; finish_reason?: string | null }>
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

interface OpenAIResponse {
  id: string
  choices: Array<{
    message: { role: string; content: string | null; tool_calls?: OpenAIToolCall[] }
    finish_reason: string
  }>
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

// ─── Request conversion ───────────────────────────────────────────────────────

function blocksToText(content: string | AnthropicContentBlock[]): string {
  if (typeof content === 'string') return content
  return content
    .filter(c => c.type === 'text')
    .map(c => (c as { type: 'text'; text: string }).text)
    .join('\n')
}

function anthropicMessagesToOpenAI(
  messages: AnthropicRequest['messages'],
  system?: string | AnthropicContentBlock[],
): unknown[] {
  const result: unknown[] = []

  // System message
  const systemText = system
    ? typeof system === 'string'
      ? system
      : blocksToText(system)
    : ''
  if (systemText) result.push({ role: 'system', content: systemText })

  for (const msg of messages) {
    const blocks = Array.isArray(msg.content) ? msg.content : null

    if (msg.role === 'assistant') {
      const toolUseBlocks = (blocks?.filter(c => c.type === 'tool_use') ??
        []) as Array<{ type: 'tool_use'; id: string; name: string; input: unknown }>
      const textBlocks = (blocks?.filter(c => c.type === 'text') ??
        []) as Array<{ type: 'text'; text: string }>

      if (toolUseBlocks.length > 0) {
        result.push({
          role: 'assistant',
          content: textBlocks.length > 0 ? textBlocks.map(t => t.text).join('\n') : null,
          tool_calls: toolUseBlocks.map(t => ({
            id: t.id,
            type: 'function' as const,
            function: { name: t.name, arguments: JSON.stringify(t.input ?? {}) },
          })),
        })
      } else {
        result.push({
          role: 'assistant',
          content: blocksToText(msg.content),
        })
      }
    } else {
      // user role
      const toolResultBlocks = (blocks?.filter(c => c.type === 'tool_result') ??
        []) as Array<{ type: 'tool_result'; tool_use_id: string; content: string | AnthropicContentBlock[] }>
      const otherBlocks = blocks?.filter(c => c.type !== 'tool_result') ?? []

      // Tool results → 'tool' role messages
      for (const tr of toolResultBlocks) {
        result.push({
          role: 'tool',
          tool_call_id: tr.tool_use_id,
          content: typeof tr.content === 'string' ? tr.content : blocksToText(tr.content),
        })
      }

      // Regular user content
      const hasOther = otherBlocks.length > 0 || typeof msg.content === 'string'
      if (hasOther) {
        const source = otherBlocks.length > 0 ? otherBlocks : msg.content
        if (typeof source === 'string') {
          result.push({ role: 'user', content: source })
        } else {
          const hasImage = (source as AnthropicContentBlock[]).some(c => c.type === 'image')
          if (hasImage) {
            result.push({
              role: 'user',
              content: (source as AnthropicContentBlock[]).map(c => {
                if (c.type === 'text')
                  return { type: 'text', text: (c as { type: 'text'; text: string }).text }
                if (c.type === 'image') {
                  const img = c as {
                    type: 'image'
                    source: { type: 'base64'; media_type: string; data: string }
                  }
                  return {
                    type: 'image_url',
                    image_url: { url: `data:${img.source.media_type};base64,${img.source.data}` },
                  }
                }
                return { type: 'text', text: '' }
              }),
            })
          } else {
            result.push({ role: 'user', content: blocksToText(source as AnthropicContentBlock[]) })
          }
        }
      }
    }
  }

  return result
}

function anthropicToOpenAI(req: AnthropicRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: anthropicMessagesToOpenAI(req.messages, req.system),
    max_tokens: req.max_tokens,
    stream: req.stream ?? false,
  }
  if (req.stream) body.stream_options = { include_usage: true }
  if (req.temperature !== undefined) body.temperature = req.temperature
  if (req.top_p !== undefined) body.top_p = req.top_p
  if (req.stop_sequences?.length) body.stop = req.stop_sequences
  if (req.tools?.length) {
    body.tools = req.tools.map(t => ({
      type: 'function',
      function: { name: t.name, description: t.description ?? '', parameters: t.input_schema },
    }))
  }
  return body
}

// ─── Response conversion ─────────────────────────────────────────────────────

const FINISH_REASON: Record<string, string> = {
  stop: 'end_turn',
  length: 'max_tokens',
  tool_calls: 'tool_use',
  function_call: 'tool_use',
  content_filter: 'stop_sequence',
}

function openAIToAnthropic(res: OpenAIResponse, model: string): Record<string, unknown> {
  const choice = res.choices?.[0]
  const content: unknown[] = []

  if (choice?.message?.tool_calls?.length) {
    if (choice.message.content)
      content.push({ type: 'text', text: choice.message.content })
    for (const tc of choice.message.tool_calls) {
      content.push({
        type: 'tool_use',
        id: tc.id,
        name: tc.function.name,
        input: (() => {
          try {
            return JSON.parse(tc.function.arguments)
          } catch {
            return {}
          }
        })(),
      })
    }
  } else {
    content.push({ type: 'text', text: choice?.message?.content ?? '' })
  }

  return {
    id: `msg_${res.id.replace(/^chatcmpl-/, '')}`,
    type: 'message',
    role: 'assistant',
    content,
    model,
    stop_reason: FINISH_REASON[choice?.finish_reason ?? 'stop'] ?? 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: res.usage?.prompt_tokens ?? 0,
      output_tokens: res.usage?.completion_tokens ?? 0,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  }
}

// ─── Streaming conversion ─────────────────────────────────────────────────────

interface StreamState {
  isFirst: boolean
  messageId: string
  model: string
  inputTokens: number
  outputTokens: number
  textOpen: boolean
  toolBlocks: Map<number, { id: string; blockIdx: number }>
  nextBlockIdx: number
  stopReason?: string | null
  finished: boolean
}

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

function* convertChunk(raw: string, s: StreamState): Generator<string> {
  if (raw === '[DONE]') {
    // Close any open blocks
    if (s.textOpen) {
      yield sse('content_block_stop', { type: 'content_block_stop', index: 0 })
      s.textOpen = false
    }
    for (const [, tb] of s.toolBlocks) {
      yield sse('content_block_stop', { type: 'content_block_stop', index: tb.blockIdx })
    }
    if (!s.finished) {
      yield sse('message_delta', {
        type: 'message_delta',
        delta: { stop_reason: s.stopReason ? (FINISH_REASON[s.stopReason] ?? 'end_turn') : 'end_turn', stop_sequence: null },
        usage: { input_tokens: s.inputTokens, output_tokens: s.outputTokens },
      })
      yield sse('message_stop', { type: 'message_stop' })
      s.finished = true
    }
    return
  }

  let chunk: OpenAIStreamChunk
  try {
    chunk = JSON.parse(raw)
  } catch {
    return
  }

  // First chunk: emit message_start + ping
  if (s.isFirst) {
    s.isFirst = false
    s.messageId = `msg_${(chunk.id ?? String(Date.now())).replace(/^chatcmpl-/, '')}`
    yield sse('message_start', {
      type: 'message_start',
      message: {
        id: s.messageId,
        type: 'message',
        role: 'assistant',
        content: [],
        model: s.model,
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: s.inputTokens, output_tokens: 0 },
      },
    })
    yield sse('ping', { type: 'ping' })
  }

  const choice = chunk.choices?.[0]

  // Usage-only chunk (no choices)
  if (!choice) {
    if (chunk.usage) {
      s.inputTokens = chunk.usage.prompt_tokens ?? s.inputTokens
      s.outputTokens = chunk.usage.completion_tokens ?? s.outputTokens
    }
    return
  }

  const delta = choice.delta

  // Text delta
  if (typeof delta.content === 'string' && delta.content.length > 0) {
    if (!s.textOpen) {
      s.textOpen = true
      yield sse('content_block_start', {
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'text', text: '' },
      })
      s.nextBlockIdx = Math.max(s.nextBlockIdx, 1)
    }
    s.outputTokens += 1 // approximate
    yield sse('content_block_delta', {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'text_delta', text: delta.content },
    })
  }

  // Tool call deltas
  if (delta.tool_calls) {
    for (const tc of delta.tool_calls) {
      const i = tc.index
      if (tc.id && !s.toolBlocks.has(i)) {
        const blockIdx = s.nextBlockIdx++
        s.toolBlocks.set(i, { id: tc.id, blockIdx })
        yield sse('content_block_start', {
          type: 'content_block_start',
          index: blockIdx,
          content_block: { type: 'tool_use', id: tc.id, name: tc.function?.name ?? '', input: {} },
        })
      }
      if (tc.function?.arguments) {
        const tb = s.toolBlocks.get(i)
        if (tb) {
          yield sse('content_block_delta', {
            type: 'content_block_delta',
            index: tb.blockIdx,
            delta: { type: 'input_json_delta', partial_json: tc.function.arguments },
          })
        }
      }
    }
  }

  // Finish reason
  if (choice.finish_reason) {
    if (s.textOpen) {
      yield sse('content_block_stop', { type: 'content_block_stop', index: 0 })
      s.textOpen = false
    }
    for (const [, tb] of s.toolBlocks) {
      yield sse('content_block_stop', { type: 'content_block_stop', index: tb.blockIdx })
    }
    s.stopReason = choice.finish_reason
  }

  if (chunk.usage) {
    s.inputTokens = chunk.usage.prompt_tokens ?? s.inputTokens
    s.outputTokens = chunk.usage.completion_tokens ?? s.outputTokens
  }
}

async function pipeStream(
  ollamaBody: ReadableStream<Uint8Array>,
  model: string,
  writer: WritableStreamDefaultWriter<Uint8Array>,
  enc: TextEncoder,
): Promise<void> {
  const state: StreamState = {
    isFirst: true,
    messageId: '',
    model,
    inputTokens: 0,
    outputTokens: 0,
    textOpen: false,
    toolBlocks: new Map(),
    nextBlockIdx: 0,
    finished: false,
  }

  const reader = ollamaBody.getReader()
  const dec = new TextDecoder()
  let buf = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      const lines = buf.split('\n')
      buf = lines.pop() ?? ''
      for (const line of lines) {
        const t = line.trim()
        if (!t.startsWith('data: ')) continue
        for (const out of convertChunk(t.slice(6), state)) {
          await writer.write(enc.encode(out))
        }
      }
    }
    // Flush remainder
    const t = buf.trim()
    if (t.startsWith('data: ')) {
      for (const out of convertChunk(t.slice(6), state)) {
        await writer.write(enc.encode(out))
      }
    }
    
    // Ensure we emit final messages if the stream ends without [DONE]
    if (!state.finished) {
      if (state.textOpen) {
        await writer.write(enc.encode(sse('content_block_stop', { type: 'content_block_stop', index: 0 })))
        state.textOpen = false
      }
      for (const [, tb] of state.toolBlocks) {
        await writer.write(enc.encode(sse('content_block_stop', { type: 'content_block_stop', index: tb.blockIdx })))
      }
      await writer.write(enc.encode(sse('message_delta', {
        type: 'message_delta',
        delta: { stop_reason: state.stopReason ? (FINISH_REASON[state.stopReason] ?? 'end_turn') : 'end_turn', stop_sequence: null },
        usage: { input_tokens: state.inputTokens, output_tokens: state.outputTokens },
      })))
      await writer.write(enc.encode(sse('message_stop', { type: 'message_stop' })))
      state.finished = true
    }
  } finally {
    reader.releaseLock()
  }
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Returns a fetch function that intercepts Anthropic `/v1/messages` calls,
 * translates them to Ollama's OpenAI-compatible API, and converts the response back.
 */
export function createOllamaFetch(
  ollamaBase: string,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const url = (input instanceof Request ? input.url : String(input)).split('?')[0]

    // Only intercept the messages endpoint
    if (!url.endsWith('/messages') && !url.includes('/messages/')) {
      return globalThis.fetch(input, init)
    }

    // Decode body (Anthropic SDK may pass a Uint8Array)
    const bodyRaw = init?.body
    const bodyText =
      bodyRaw instanceof Uint8Array
        ? new TextDecoder().decode(bodyRaw)
        : typeof bodyRaw === 'string'
          ? bodyRaw
          : ''

    let req: AnthropicRequest
    try {
      req = JSON.parse(bodyText)
    } catch {
      return new Response(
        JSON.stringify({
          type: 'error',
          error: { type: 'invalid_request_error', message: 'Invalid JSON body' },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const isStreaming = req.stream ?? false
    const model = req.model
    const openaiBody = anthropicToOpenAI(req)

    // Call Ollama
    let ollamaRes: Response
    try {
      ollamaRes = await globalThis.fetch(`${ollamaBase}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(openaiBody),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return new Response(
        JSON.stringify({
          type: 'error',
          error: {
            type: 'api_error',
            message: `Failed to connect to Ollama at ${ollamaBase}: ${msg}`,
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      )
    }

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text().catch(() => '')
      return new Response(
        JSON.stringify({
          type: 'error',
          error: { type: 'api_error', message: `Ollama ${ollamaRes.status}: ${errText}` },
        }),
        { status: ollamaRes.status, headers: { 'Content-Type': 'application/json' } },
      )
    }

    // Non-streaming
    if (!isStreaming) {
      const openaiData = (await ollamaRes.json()) as OpenAIResponse
      return new Response(JSON.stringify(openAIToAnthropic(openaiData, model)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Streaming
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const writer = writable.getWriter()
    const enc = new TextEncoder()

    if (!ollamaRes.body) {
      await writer.close()
    } else {
      pipeStream(ollamaRes.body, model, writer, enc)
        .then(() => writer.close())
        .catch(e => writer.abort(e))
    }

    return new Response(readable, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
    })
  }
}
