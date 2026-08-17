import os

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel
from twscrape import API, AccountsPool

DB_FILE = os.environ.get("ACCOUNTS_DB_FILE", "/app/data/accounts.db")

app = FastAPI(title="twitter-scraper")

_pool: AccountsPool | None = None


def get_pool() -> AccountsPool:
    global _pool
    if _pool is None:
        _pool = AccountsPool(db_file=DB_FILE)
    return _pool


def get_api(pool: AccountsPool = Depends(get_pool)) -> API:
    return API(pool=pool)


class AddAccountRequest(BaseModel):
    username: str
    auth_token: str
    ct0: str


@app.post("/accounts")
async def add_account(body: AddAccountRequest, pool: AccountsPool = Depends(get_pool)):
    cookie_string = f"auth_token={body.auth_token}; ct0={body.ct0}"
    try:
        await pool.add_account_cookies(body.username, cookie_string)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"username": body.username, "status": "ok"}


@app.get("/accounts")
async def list_accounts(pool: AccountsPool = Depends(get_pool)):
    accounts = await pool.get_all()
    return {
        "accounts": [
            {
                "username": a.username,
                "active": a.active,
                "last_used": a.last_used.isoformat() if a.last_used else None,
                # Deliberately NOT using twscrape's own accounts_info(), which
                # truncates this to 60 chars — the full message is what lets a
                # human tell "cookie expired, re-add it" apart from "actually
                # suspended" apart from "rate-limited but mislabeled as a ban".
                "error_msg": a.error_msg,
            }
            for a in accounts
        ]
    }


@app.delete("/accounts/{username}")
async def remove_account(username: str, pool: AccountsPool = Depends(get_pool)):
    # Hard delete, not deactivate — this is a colleague's session cookie, not
    # generic app state; a departing/rotating colleague's cookie material
    # should be fully purged. Re-adding is an upsert, so this doesn't cost us
    # any recovery ability.
    await pool.delete_accounts(username)
    return {"username": username, "status": "deleted"}


async def _active_count(pool: AccountsPool) -> int:
    accounts = await pool.get_all()
    return sum(1 for a in accounts if a.active)


@app.get("/users/{handle}/tweets")
async def get_user_tweets(
    handle: str,
    limit: int = 20,
    pool: AccountsPool = Depends(get_pool),
    api: API = Depends(get_api),
):
    if await _active_count(pool) == 0:
        raise HTTPException(status_code=503, detail="no active accounts")

    user = await api.user_by_login(handle)
    if user is None:
        # twscrape returns the same None whether the handle is genuinely
        # suspended/missing OR every account just got locked out between our
        # active-count check above and this call — re-check pool health before
        # deciding which error to surface, so a fully-dead pool is never
        # reported as "handle not found".
        if await _active_count(pool) == 0:
            raise HTTPException(status_code=503, detail="no active accounts")
        raise HTTPException(status_code=404, detail=f"handle '{handle}' not found or suspended")

    tweets = []
    async for t in api.user_tweets(user.id, limit=limit):
        tweets.append(_serialize_tweet(t))
    return {"tweets": tweets}


def _serialize_tweet(t) -> dict:
    screen_name = (t.user.username if t.user and t.user.username else None) or "i"
    return {
        "id": str(t.id),
        "screen_name": screen_name,
        # Must match server/src/tikhub/adapters/twitter-mapper.ts's URL
        # convention exactly (https://twitter.com/<screen_name>/status/<id>,
        # not twscrape's own x.com-based Tweet.url) — otherwise the same
        # tweet fetched via TikHub vs. here produces two different `url`
        # values and Hotspot's @@unique([url, source]) won't dedupe it.
        "url": f"https://twitter.com/{screen_name}/status/{t.id}",
        "text": t.rawContent,
        "created_at": t.date.isoformat() if t.date else None,
        "like_count": t.likeCount,
        "retweet_count": t.retweetCount,
        "quote_count": t.quoteCount,
        "reply_count": t.replyCount,
        "view_count": t.viewCount,
        "media": _serialize_media(t.media),
        "author": {
            "name": t.user.displayname if t.user else screen_name,
            "username": screen_name,
            "followers": t.user.followersCount if t.user else None,
            "verified": bool(t.user.verified) if t.user else None,
        },
    }


def _serialize_media(media) -> list[dict]:
    if media is None:
        return []
    items: list[dict] = []
    for p in media.photos:
        items.append({"type": "photo", "url": p.url})
    for v in media.videos:
        best = max(v.variants, key=lambda variant: variant.bitrate, default=None)
        if best:
            items.append({"type": "video", "url": best.url, "preview_url": v.thumbnailUrl})
    for a in media.animated:
        items.append({"type": "gif", "url": a.videoUrl, "preview_url": a.thumbnailUrl})
    return items
