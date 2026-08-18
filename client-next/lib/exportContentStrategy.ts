import type { MonitoredAccount, AccountContentProfile, DistilledPattern } from '../services/api';

/** Strips characters that are unsafe in a filename on Windows and/or macOS.
 *  CJK characters are left untouched — only ASCII path-breaking characters
 *  are removed, since the LLM's own "avoid special characters" instruction
 *  (account-distillation-prompt.ts) is advisory, never trusted for something
 *  that becomes a filesystem path. */
export function sanitizeFilenamePart(input: string, maxLen = 24): string {
  const cleaned = input
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f]/g, '')
    .replace(/\s+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, maxLen)
    .replace(/[.\s]+$/, '');
  return cleaned || 'untitled';
}

export function buildContentStrategyFilename(opts: {
  platform: string;
  handle: string;
  domain: string | null;
  styleSummary: string | null;
  generatedAt: string;
}): string {
  const date = opts.generatedAt.slice(0, 10).replace(/-/g, '');
  return [
    sanitizeFilenamePart(opts.platform),
    sanitizeFilenamePart(opts.handle),
    'content-strategy',
    sanitizeFilenamePart(opts.domain ?? '未分类'),
    sanitizeFilenamePart(opts.styleSummary ?? '综合风格'),
    date,
  ].join('-') + '.md';
}

/** Old profiles distilled before patternType existed have no value for it at
 *  runtime (JSON.parse doesn't backfill missing fields) — treat as
 *  copywriting, since that's the only type that existed then. */
function resolvePatternType(p: DistilledPattern): 'copywriting' | 'operations' {
  return p.patternType === 'operations' ? 'operations' : 'copywriting';
}

function escapeFrontmatterValue(value: string): string {
  return value.replace(/"/g, "'");
}

const PATTERN_TYPE_LABEL: Record<'copywriting' | 'operations', string> = {
  copywriting: '文案模式',
  operations: '运营手段',
};

function renderPattern(p: DistilledPattern, displayIndex: number): string {
  const evidenceLines = p.evidenceHotspots
    .map((h) => `- [${h.title.replace(/\n/g, ' ').slice(0, 80)}](${h.url})${h.likeCount != null ? `（点赞 ${h.likeCount}）` : ''}`)
    .join('\n');

  return `## ${PATTERN_TYPE_LABEL[resolvePatternType(p)]} ${displayIndex}：${p.interpretation}

- **表达模式（R/I）**：${p.interpretation}
- **执行指令（E）**：${p.execution}
- **适用场景（A）**：${p.futureTrigger || '（未提供）'}
- **边界（B）**：${p.boundary || '（未提供）'}

**证据（Evidence）**
${evidenceLines || '（无）'}
`;
}

export function buildSkillMarkdown(
  account: Pick<MonitoredAccount, 'platform' | 'handle' | 'label'>,
  profile: Pick<AccountContentProfile, 'domain' | 'styleSummary' | 'sourceCount' | 'generatedAt'>,
  patterns: DistilledPattern[],
): string {
  const accountName = account.label ?? account.handle;
  const domain = profile.domain ?? '未分类';
  const styleSummary = profile.styleSummary ?? '综合风格';

  const copywriting = patterns.filter((p) => resolvePatternType(p) === 'copywriting');
  const operations = patterns.filter((p) => resolvePatternType(p) === 'operations');

  const sections: string[] = [];
  copywriting.forEach((p, i) => sections.push(renderPattern(p, i + 1)));
  operations.forEach((p, i) => sections.push(renderPattern(p, i + 1)));

  return `---
account: "${escapeFrontmatterValue(accountName)}"
platform: "${escapeFrontmatterValue(account.platform)}"
handle: "${escapeFrontmatterValue(account.handle)}"
domain: "${escapeFrontmatterValue(domain)}"
style: "${escapeFrontmatterValue(styleSummary)}"
source_count: ${profile.sourceCount}
generated_at: "${profile.generatedAt}"
methodology: "仓颉skill RIA-TV++（V1 跨域验证 / V2 预测力 / V3 独特性）"
scope_note: "仅覆盖文案与运营手段——口播稿/配音/BGM 需要音频转写或视频内容分析能力，本项目暂不支持"
---

# ${accountName} 内容策略 SKILL

> 领域：${domain} · 风格：${styleSummary} · 基于 ${profile.sourceCount} 条爆帖蒸馏

${sections.join('\n')}`;
}

/** Triggers a browser download of the given text as a file — no backend
 *  round-trip needed since the profile data is already in memory. */
export function downloadTextFile(filename: string, content: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
