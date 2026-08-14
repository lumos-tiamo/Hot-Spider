import type { SearchResult } from '../types';

export interface CocoLoopSkillRaw {
  id: string;
  slug: string;
  creator?: string;
  creatorSlug?: string;
  title: string;
  titleCn?: string;
  emoji?: string;
  description?: string;
  bssLevel?: string;
  favorites?: string;
  downloads?: string;
  installs?: string;
  recommend?: string;
  downloadUrl: string;
  is_featured?: boolean;
}

/**
 * CocoLoop's RSC payload mixes TWO different encodings for non-ASCII text
 * across different sections of the SAME response (confirmed live,
 * 2026-08-14): some skill objects have their text byte-per-\u00XX escaped
 * (as if each UTF-8 byte were its own Latin-1 character), while others carry
 * the real Unicode characters directly, already correctly decoded.
 *
 * A single global transform can't fix both at once — decoding \u00XX escapes
 * as real codepoints leaves already-correct text alone (good), but a
 * generic string-level Latin-1 reinterpretation of the WHOLE text mangles
 * that already-correct text (multi-byte codepoints get truncated to one
 * byte). So this walks the text char-by-char instead: a \u00XX escape
 * contributes its literal byte value; any other non-ASCII character
 * (already-correct real text) gets UTF-8-encoded back into its own bytes.
 * Decoding the resulting byte stream as UTF-8 reconstructs both cases
 * correctly — for already-correct text this round-trips to itself.
 */
function fixMisencodedUtf8(text: string): string {
  const bytes: number[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\' && text[i + 1] === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
      bytes.push(parseInt(text.slice(i + 2, i + 6), 16) & 0xff);
      i += 6;
    } else if (text[i] === '\\' && (text[i + 1] === '"' || text[i + 1] === '\\' || text[i + 1] === '/')) {
      bytes.push(text.charCodeAt(i + 1));
      i += 2;
    } else if (text[i] === '\\' && text[i + 1] === 'n') {
      bytes.push(0x0a);
      i += 2;
    } else {
      const codePoint = text.codePointAt(i)!;
      if (codePoint > 0x7f) {
        const char = String.fromCodePoint(codePoint);
        for (const b of Buffer.from(char, 'utf-8')) bytes.push(b);
        i += char.length; // 2 for astral/surrogate-pair characters, 1 otherwise
      } else {
        bytes.push(codePoint);
        i += 1;
      }
    }
  }
  return Buffer.from(bytes).toString('utf-8');
}

/** Finds the substring from `start` (the opening `{`) through its matching closing `}`. */
function extractBalancedObject(s: string, start: number): string | null {
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Extracts every embedded skill object from CocoLoop's homepage HTML — the
 * data is server-rendered directly into `self.__next_f.push([1,"..."])` RSC
 * chunks (no client-side-only fetch, so no headless browser is needed).
 * Dedupes by id, keeping first-occurrence order — the homepage lists its
 * overall ranking section first, so that order doubles as a rank for
 * scoreTrendingRank().
 */
export function extractCocoLoopSkills(html: string): CocoLoopSkillRaw[] {
  const chunkMatches = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)];
  if (chunkMatches.length === 0) return [];

  const raw = chunkMatches.map((m) => m[1]).join('');
  let decoded: string;
  try {
    decoded = fixMisencodedUtf8(raw);
  } catch {
    decoded = raw;
  }

  const skills: CocoLoopSkillRaw[] = [];
  const seen = new Set<string>();
  for (const m of decoded.matchAll(/\{"id":"\d+","slug":/g)) {
    const objText = extractBalancedObject(decoded, m.index!);
    if (!objText) continue;
    try {
      const obj = JSON.parse(objText) as CocoLoopSkillRaw;
      if (!obj.downloadUrl || seen.has(obj.id)) continue;
      seen.add(obj.id);
      skills.push(obj);
    } catch {
      // not a well-formed skill object (partial match) — skip
    }
  }
  return skills;
}

function parseAbbreviatedCount(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const match = value.match(/^([\d.]+)\s*([kKwW万]?)/);
  if (!match) return undefined;
  const n = parseFloat(match[1]);
  if (Number.isNaN(n)) return undefined;
  const unit = match[2].toLowerCase();
  if (unit === 'k') return Math.round(n * 1000);
  if (unit === 'w' || unit === '万') return Math.round(n * 10000);
  return Math.round(n);
}

/** downloadUrl (a direct .zip) is used as the canonical url — CocoLoop skill pages have no confirmed stable URL pattern to link to instead. */
export function mapCocoLoopSkillToSearchResult(skill: CocoLoopSkillRaw): SearchResult {
  const title = skill.titleCn && skill.titleCn !== skill.title ? `${skill.title} · ${skill.titleCn}` : skill.title;
  return {
    title: skill.emoji ? `${skill.emoji} ${title}` : title,
    content: skill.description || title,
    url: skill.downloadUrl,
    source: 'cocoloop',
    sourceId: skill.id,
    viewCount: parseAbbreviatedCount(skill.downloads),
    likeCount: parseAbbreviatedCount(skill.favorites),
    author: skill.creator ? { name: skill.creator, username: skill.creatorSlug } : undefined,
  };
}
