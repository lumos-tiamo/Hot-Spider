import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import type { SearchResult } from '../types';
import { extractCocoLoopSkills, mapCocoLoopSkillToSearchResult } from '../utils/cocoloop-parser';

const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/**
 * CocoLoop (hub.cocoloop.cn) — a Claude/OpenClaw Agent Skill marketplace.
 * Its homepage server-renders the full skill ranking directly into the
 * Next.js RSC payload (no client-side-only fetch), so — unlike SkillHub,
 * whose ranking table genuinely only loads after JS execution and would
 * need a real headless browser — a plain HTTP GET + text extraction is
 * enough here. See utils/cocoloop-parser.ts for the extraction/decoding
 * logic (that file carries the interesting complexity; this service is
 * just the HTTP fetch + graceful degradation shell, matching every other
 * source in this codebase, e.g. ChinaSearchService.searchSogou).
 */
@Injectable()
export class CocoLoopService {
  private readonly logger = new Logger(CocoLoopService.name);

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const response = await axios.get<string>('https://hub.cocoloop.cn/', {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        timeout: 15000,
      });
      const skills = extractCocoLoopSkills(response.data);
      if (skills.length === 0) {
        this.logger.warn('CocoLoop: 0 skills extracted — the site may have changed its RSC payload shape');
      }
      return skills.map(mapCocoLoopSkillToSearchResult);
    } catch (error) {
      this.logger.error(`CocoLoop fetch error: ${error instanceof Error ? error.message : error}`);
      return [];
    }
  }
}
