/**
 * Consumes the chat SSE stream (POST /api/chat/sessions/:id/stream). Can't use
 * the browser's native EventSource here — it only supports GET, and this
 * endpoint needs a POST body — so this reads the fetch response body directly
 * and parses SSE framing by hand: events are separated by a blank line
 * (`\n\n`), and every line of one event is `data:`-prefixed (see
 * server/src/chat/sse-framing.ts, the producing side of this same framing).
 */
export async function streamChat(
  sessionId: string,
  message: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(`/api/chat/sessions/${sessionId}/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? ''; // last element may be an incomplete event — keep it for next read

    for (const evt of events) {
      const text = evt
        .split('\n')
        .filter((line) => line.startsWith('data: '))
        .map((line) => line.slice('data: '.length))
        .join('\n');
      if (text) onChunk(text);
    }
  }
}
