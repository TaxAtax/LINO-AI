import { createServer } from 'node:http'

const PORT = 8787

const SAMPLE = `# 测试回复

这是一条来自 **本地 mock 接口** 的流式回复，用来验证 Markdown 渲染。

- 支持列表
- 支持 \`行内代码\`
- 支持链接

\`\`\`js
const answer = 42
console.log('hello', answer)
\`\`\`

[OpenAI 文档](https://platform.openai.com/docs)
`

const SLOW = `这是一条慢速回复，用于测试暂停生成。\n\n${'内容会持续输出，'.repeat(20)}`

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}

const retryFailures = new Map()

function json(response, status, payload) {
  response.writeHead(status, {
    ...CORS,
    'Content-Type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

function chunkText(text, size = 3) {
  const chunks = []
  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size))
  }
  return chunks
}

const server = createServer((request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, CORS)
    response.end()
    return
  }

  if (request.method === 'GET' && request.url === '/v1/models') {
    json(response, 200, { data: [{ id: 'mock' }, { id: 'slow' }] })
    return
  }

  if (request.method !== 'POST' || !request.url?.endsWith('/chat/completions')) {
    json(response, 404, { error: { message: 'not found' } })
    return
  }

  let body = ''
  request.on('data', (chunk) => {
    body += chunk
  })

  request.on('end', () => {
    let payload
    try {
      payload = JSON.parse(body)
    } catch {
      json(response, 400, { error: { message: 'invalid json' } })
      return
    }

    const messages = Array.isArray(payload.messages) ? payload.messages : []
    const last = [...messages].reverse().find((item) => item.role === 'user')
    const text = String(last?.content ?? '')
    const authorization = String(request.headers.authorization ?? '')

    console.log(
      `POST model=${payload.model} chars=${text.length} text=${JSON.stringify(text.slice(0, 12))} auth=${authorization ? 'yes' : 'no'}`,
    )

    if (text.includes('触发错误') || authorization.includes('bad-key')) {
      json(response, 401, {
        error: { message: '模拟的 API Key 无效，请检查设置' },
      })
      return
    }

    if (text.includes('重试测试') && !retryFailures.has(text)) {
      retryFailures.set(text, true)
      json(response, 500, {
        error: { message: '模拟的临时故障，重试即可恢复' },
      })
      return
    }

    const slow = text.includes('慢速') || payload.model === 'slow'
    const source = text.includes('慢速') ? SLOW : SAMPLE
    const chunks = chunkText(source, slow ? 2 : 3)
    const delay = slow ? 250 : 22

    response.writeHead(200, {
      ...CORS,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })

    let index = 0
    let closed = false

    response.on('close', () => {
      closed = true
    })

    const timer = setInterval(() => {
      if (closed || response.writableEnded) {
        clearInterval(timer)
        return
      }

      if (index >= chunks.length) {
        clearInterval(timer)
        console.log('stream done')
        response.write('data: [DONE]\n\n')
        response.end()
        return
      }

      const delta = chunks[index]
      index += 1
      response.write(
        `data: ${JSON.stringify({ choices: [{ delta: { content: delta } }] })}\n\n`,
      )
    }, delay)
  })
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`mock api listening on http://127.0.0.1:${PORT}/v1`)
})
