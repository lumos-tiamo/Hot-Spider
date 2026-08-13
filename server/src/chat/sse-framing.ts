/**
 * Frames one streamed chat chunk as a spec-compliant SSE event: terminated by
 * a blank line, with every line of a multi-line chunk individually
 * `data:`-prefixed. Per the SSE spec, a continuation line with no recognized
 * field name is silently dropped — writing `data: ${chunk}\n\n` directly
 * would truncate any chunk containing its own newline.
 */
export function frameSseEvent(chunk: string): string {
  const framed = chunk.split('\n').map(line => `data: ${line}`).join('\n');
  return `${framed}\n\n`;
}
