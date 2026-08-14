import { ref } from 'vue'

export function useSSE(url: string) {
  const messages = ref<string[]>([])
  const result = ref<any>(null)
  const isLoading = ref(true)
  const controller = new AbortController()

  const startSSE = () => {
    fetch(url, { signal: controller.signal })
      .then((response) => {
        const reader = response.body?.getReader()
        const decoder = new TextDecoder('utf-8')
        let buffer = ''

        const readChunk = () => {
          reader?.read().then(({ done, value }) => {
            if (done) {
              isLoading.value = false
              return
            }
            const chunk = decoder.decode(value, { stream: true })
            buffer += chunk

            // 以双换行分割事件块
            const events = buffer.split('\n\n')
            // 最后一个可能是不完整，保留在 buffer
            buffer = events.pop() || ''

            for (const evt of events) {
              const lines = evt.split('\n')
              for (const line of lines) {
                const trimmed = line.trim()
                if (!trimmed) continue
                // 仅解析以 data: 开头的行
                if (trimmed.startsWith('data:')) {
                  const jsonPart = trimmed.slice(5).trim()
                  if (!jsonPart) continue
                  try {
                    const data = JSON.parse(jsonPart)
                    if (data.message) {
                      messages.value.push(data.message)
                    }
                    if (data.code !== undefined) {
                      result.value = data
                      isLoading.value = false
                    }
                  } catch (e) {
                    // 忽略无法解析的行
                    // console.warn('无法解析 SSE data 行:', jsonPart)
                  }
                }
              }
            }
            readChunk()
          })
        }
        readChunk()
      })
      .catch((error) => {
        console.error('SSE 错误:', error)
        isLoading.value = false
      })
  }

  const stopSSE = () => {
    try {
      controller.abort()
    } catch {}
    isLoading.value = false
  }

  return { messages, result, isLoading, startSSE, stopSSE }
}

