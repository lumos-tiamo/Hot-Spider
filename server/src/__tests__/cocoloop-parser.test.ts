import { describe, it, expect } from 'vitest';
import { extractCocoLoopSkills, mapCocoLoopSkillToSearchResult } from '../utils/cocoloop-parser';

/**
 * Mimics CocoLoop's actual RSC wire mis-encoding: each UTF-8 byte of the
 * original text is JSON-escaped individually as \u00XX (as if it were a
 * Latin-1 character), not the real Unicode codepoint. Used only to build
 * realistic fixtures below — the parser itself must reverse this.
 */
function encodeAsCocoLoopDoes(jsonText: string): string {
  const bytes = Buffer.from(jsonText, 'utf-8');
  let out = '';
  for (const byte of bytes) {
    const ch = String.fromCharCode(byte);
    if (ch === '"') out += '\\"';
    else if (ch === '\\') out += '\\\\';
    else if (byte < 0x20 || byte > 0x7e) out += `\\u${byte.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return out;
}

function buildFixture(skills: object[]): string {
  const sectionsJson = JSON.stringify({ 总排行: skills });
  const escaped = encodeAsCocoLoopDoes(sectionsJson);
  return `<html><script>self.__next_f.push([1,"29:${escaped}"])</script></html>`;
}

/**
 * CocoLoop's real page mixes BOTH encodings across sections in the same
 * response: some skill objects have their non-ASCII text byte-per-\u00XX
 * escaped (what buildFixture() above simulates), while others carry the
 * real Unicode characters directly, unescaped, standard JSON.stringify
 * output — confirmed by capturing a live response (2026-08-14). Only
 * standard `"` and `\` need JS-string escaping here; real Unicode chars are
 * left as actual characters, matching that second, more common case.
 */
function buildFixtureWithRealUnicode(skills: object[]): string {
  const sectionsJson = JSON.stringify({ 总排行: skills });
  const jsStringEscaped = sectionsJson.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `<html><script>self.__next_f.push([1,"29:${jsStringEscaped}"])</script></html>`;
}

describe('extractCocoLoopSkills', () => {
  it('extracts skill objects and correctly decodes mis-encoded Chinese text', () => {
    const html = buildFixture([
      {
        id: '2032', slug: 'yt-transcript', creator: 'Alti-Systems', creatorSlug: 'alti-systems',
        title: 'yt-transcript', titleCn: '一键提取视频字幕精华', emoji: '📜',
        description: '基于 Supadata API 的字幕提取工具', bssLevel: 'A',
        favorites: '16k', downloads: '4.1k', installs: '1k', recommend: '100%推荐',
        downloadUrl: 'https://dl.cocoloop.cn/bss/skills/yt-transcript.zip', is_featured: false,
      },
    ]);

    const skills = extractCocoLoopSkills(html);

    expect(skills).toHaveLength(1);
    expect(skills[0].titleCn).toBe('一键提取视频字幕精华');
    expect(skills[0].description).toBe('基于 Supadata API 的字幕提取工具');
    expect(skills[0].downloadUrl).toBe('https://dl.cocoloop.cn/bss/skills/yt-transcript.zip');
  });

  it('dedupes repeated ids, keeping first-occurrence order', () => {
    const html = buildFixture([
      { id: '1', slug: 'a', title: 'A', downloadUrl: 'https://x/a.zip' },
      { id: '2', slug: 'b', title: 'B', downloadUrl: 'https://x/b.zip' },
      { id: '1', slug: 'a', title: 'A duplicate', downloadUrl: 'https://x/a.zip' },
    ]);

    const skills = extractCocoLoopSkills(html);

    expect(skills.map((s) => s.id)).toEqual(['1', '2']);
    expect(skills[0].title).toBe('A'); // first occurrence wins, not the duplicate
  });

  it('skips objects that lack a downloadUrl (not a real skill entry)', () => {
    const html = buildFixture([{ id: '99', slug: 'not-a-skill', title: 'No download' }]);
    const skills = extractCocoLoopSkills(html);
    expect(skills).toEqual([]);
  });

  it('returns an empty array when the page has no RSC push chunks at all', () => {
    expect(extractCocoLoopSkills('<html><body>nothing here</body></html>')).toEqual([]);
  });

  it('correctly decodes Chinese text that is already real Unicode (not byte-escaped) — the other encoding CocoLoop actually uses', () => {
    const html = buildFixtureWithRealUnicode([
      {
        id: '12277', slug: 'self-improving-agent', creator: 'pskoett',
        title: 'Self-Improving Agent', titleCn: '让AI记住教训，不再重复犯错', emoji: '📝',
        description: '安全的自改进日志系统', downloadUrl: 'https://dl.cocoloop.cn/x.zip',
      },
    ]);

    const skills = extractCocoLoopSkills(html);

    expect(skills).toHaveLength(1);
    expect(skills[0].titleCn).toBe('让AI记住教训，不再重复犯错');
    expect(skills[0].emoji).toBe('📝');
  });

  it('correctly decodes both encodings when they appear in the same page', () => {
    const escapedChunk = buildFixture([
      { id: '1', slug: 'a', title: 'A', titleCn: '字节转义版本', downloadUrl: 'https://x/a.zip' },
    ]).match(/push\(\[1,"(.*)"\]\)/)![1];
    const realUnicodeChunk = buildFixtureWithRealUnicode([
      { id: '2', slug: 'b', title: 'B', titleCn: '真实字符版本', downloadUrl: 'https://x/b.zip' },
    ]).match(/push\(\[1,"(.*)"\]\)/)![1];
    const html = `<html><script>self.__next_f.push([1,"${escapedChunk}"]);self.__next_f.push([1,"${realUnicodeChunk}"])</script></html>`;

    const skills = extractCocoLoopSkills(html);

    expect(skills.map((s) => s.titleCn)).toEqual(['字节转义版本', '真实字符版本']);
  });
});

describe('mapCocoLoopSkillToSearchResult', () => {
  const SKILL = {
    id: '2032', slug: 'yt-transcript', creator: 'Alti-Systems', creatorSlug: 'alti-systems',
    title: 'yt-transcript', titleCn: '一键提取视频字幕精华', emoji: '📜',
    description: '基于 Supadata API 的字幕提取工具', bssLevel: 'A',
    favorites: '16k', downloads: '4.1k', installs: '1k', recommend: '100%推荐',
    downloadUrl: 'https://dl.cocoloop.cn/bss/skills/yt-transcript.zip', is_featured: false,
  };

  it('combines emoji + title + titleCn into the display title', () => {
    const result = mapCocoLoopSkillToSearchResult(SKILL);
    expect(result.title).toBe('📜 yt-transcript · 一键提取视频字幕精华');
  });

  it('maps url/source/sourceId', () => {
    const result = mapCocoLoopSkillToSearchResult(SKILL);
    expect(result.url).toBe('https://dl.cocoloop.cn/bss/skills/yt-transcript.zip');
    expect(result.source).toBe('cocoloop');
    expect(result.sourceId).toBe('2032');
  });

  it('parses abbreviated k-suffixed counts into real numbers for downloads/favorites', () => {
    const result = mapCocoLoopSkillToSearchResult(SKILL);
    expect(result.viewCount).toBe(4100);
    expect(result.likeCount).toBe(16000);
  });

  it('maps creator into author', () => {
    const result = mapCocoLoopSkillToSearchResult(SKILL);
    expect(result.author).toEqual({ name: 'Alti-Systems', username: 'alti-systems' });
  });

  it('omits the titleCn suffix when it is identical to title (no duplication)', () => {
    const result = mapCocoLoopSkillToSearchResult({ ...SKILL, titleCn: SKILL.title });
    expect(result.title).toBe('📜 yt-transcript');
  });

  it('handles a minimal skill with only the required fields', () => {
    const minimal = { id: '1', slug: 'x', title: 'X', downloadUrl: 'https://x/x.zip' };
    const result = mapCocoLoopSkillToSearchResult(minimal);
    expect(result.title).toBe('X');
    expect(result.author).toBeUndefined();
    expect(result.viewCount).toBeUndefined();
  });
});
