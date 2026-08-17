import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { TwitterScraperAdapter } from './twitter-scraper.adapter';

/**
 * Thin proxy to the twitter-scraper sidecar's own /accounts endpoints — the
 * frontend never talks to the internal-only sidecar directly. Never echoes
 * auth_token/ct0 back in any response, in either direction: a leaked cookie
 * lets someone log in as that colleague on X, not just burn API quota.
 */
@Controller('api/twitter-scraper/accounts')
export class TwitterScraperAccountsController {
  constructor(private readonly scraperAdapter: TwitterScraperAdapter) {}

  @Get()
  listAccounts() {
    return this.scraperAdapter.listAccounts();
  }

  @Post()
  addAccount(@Body() body: { username: string; authToken: string; ct0: string }) {
    return this.scraperAdapter.addAccount(body);
  }

  @Delete(':username')
  removeAccount(@Param('username') username: string) {
    return this.scraperAdapter.removeAccount(username);
  }
}
