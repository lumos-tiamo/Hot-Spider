import { describe, it, expect } from 'vitest';
import { frameSseEvent } from '../chat/sse-framing';

describe('frameSseEvent', () => {
  it('wraps a single-line chunk in one data: line and terminates with a blank line', () => {
    expect(frameSseEvent('hello')).toBe('data: hello\n\n');
  });

  it('prefixes every line of a multi-line chunk with data: — an unprefixed continuation line is dropped per the SSE spec', () => {
    expect(frameSseEvent('Hello\nWorld')).toBe('data: Hello\ndata: World\n\n');
  });

  it('still terminates with a blank line for an empty chunk', () => {
    expect(frameSseEvent('')).toBe('data: \n\n');
  });
});
