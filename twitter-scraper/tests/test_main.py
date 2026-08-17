"""
Tests use fake AccountsPool/API stand-ins (duck-typed to the exact methods
main.py calls) rather than a real twscrape pool — twscrape's classes do real
SQLite I/O and network calls, so faking at this seam keeps tests fast and
deterministic while still exercising main.py's own request/response logic.
"""
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import app, get_pool, get_api


class FakeAccount:
    def __init__(self, username, active=True, last_used=None, error_msg=None):
        self.username = username
        self.active = active
        self.last_used = last_used
        self.error_msg = error_msg


class FakePool:
    def __init__(self, accounts=None):
        self._accounts = accounts or []
        self.added = []
        self.deleted = []

    async def get_all(self):
        return self._accounts

    async def add_account_cookies(self, username, cookies):
        parsed = dict(x.strip().split("=", 1) for x in cookies.split(";") if "=" in x)
        if not parsed.get("auth_token") or not parsed.get("ct0"):
            raise ValueError("Cookies must include auth_token and ct0")
        self.added.append((username, cookies))
        self._accounts.append(FakeAccount(username, active=True))

    async def delete_accounts(self, usernames):
        usernames = usernames if isinstance(usernames, list) else [usernames]
        self.deleted.extend(usernames)
        self._accounts = [a for a in self._accounts if a.username not in usernames]


class FakeUser:
    def __init__(self, id, username, displayname="Display", followers=100, verified=False):
        self.id = id
        self.username = username
        self.displayname = displayname
        self.followersCount = followers
        self.verified = verified


class FakeMedia:
    photos = []
    videos = []
    animated = []


class FakeTweet:
    def __init__(self, id, user, text="hello", like=1, retweet=2, quote=3, reply=4, views=100):
        self.id = id
        self.user = user
        self.rawContent = text
        self.date = datetime(2026, 8, 17, 10, 0, 0, tzinfo=timezone.utc)
        self.likeCount = like
        self.retweetCount = retweet
        self.quoteCount = quote
        self.replyCount = reply
        self.viewCount = views
        self.media = FakeMedia()


class FakeApi:
    def __init__(self, user=None, tweets=None):
        self._user = user
        self._tweets = tweets or []

    async def user_by_login(self, login):
        return self._user

    async def user_tweets(self, uid, limit=-1):
        for t in self._tweets:
            yield t


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def override(pool=None, api=None):
    if pool is not None:
        app.dependency_overrides[get_pool] = lambda: pool
    if api is not None:
        app.dependency_overrides[get_api] = lambda: api


def test_add_account_registers_cookie(client):
    pool = FakePool()
    override(pool=pool)

    res = client.post("/accounts", json={"username": "alice", "auth_token": "tok", "ct0": "ct0val"})

    assert res.status_code == 200
    assert pool.added == [("alice", "auth_token=tok; ct0=ct0val")]


def test_add_account_rejects_incomplete_cookies(client):
    pool = FakePool()
    override(pool=pool)

    res = client.post("/accounts", json={"username": "alice", "auth_token": "", "ct0": ""})

    assert res.status_code == 400


def test_list_accounts_returns_untruncated_error_msg(client):
    long_error = "x" * 200
    pool = FakePool([FakeAccount("bob", active=False, error_msg=long_error)])
    override(pool=pool)

    res = client.get("/accounts")

    assert res.status_code == 200
    body = res.json()
    assert body["accounts"][0]["username"] == "bob"
    assert body["accounts"][0]["active"] is False
    assert len(body["accounts"][0]["error_msg"]) == 200


def test_delete_account_removes_it(client):
    pool = FakePool([FakeAccount("carol")])
    override(pool=pool)

    res = client.delete("/accounts/carol")

    assert res.status_code == 200
    assert pool.deleted == ["carol"]


def test_get_tweets_returns_503_when_no_active_accounts(client):
    pool = FakePool([FakeAccount("dead", active=False)])
    override(pool=pool, api=FakeApi())

    res = client.get("/users/someone/tweets")

    assert res.status_code == 503


def test_get_tweets_returns_404_for_unresolvable_handle_when_pool_healthy(client):
    pool = FakePool([FakeAccount("alive", active=True)])
    override(pool=pool, api=FakeApi(user=None))

    res = client.get("/users/ghost/tweets")

    assert res.status_code == 404


def test_get_tweets_happy_path_maps_fields_and_url_matches_twitter_mapper_convention(client):
    user = FakeUser(id=42, username="elonmusk")
    tweet = FakeTweet(id=123456789, user=user)
    pool = FakePool([FakeAccount("alive", active=True)])
    override(pool=pool, api=FakeApi(user=user, tweets=[tweet]))

    res = client.get("/users/elonmusk/tweets?limit=5")

    assert res.status_code == 200
    tweets = res.json()["tweets"]
    assert len(tweets) == 1
    t = tweets[0]
    assert t["id"] == "123456789"
    assert t["screen_name"] == "elonmusk"
    # Must match server/src/tikhub/adapters/twitter-mapper.ts's URL convention
    # exactly (https://twitter.com/<screen_name>/status/<id>), or the same
    # tweet fetched via TikHub vs. this sidecar produces two different `url`
    # values and Hotspot's @@unique([url, source]) constraint won't dedupe it.
    assert t["url"] == "https://twitter.com/elonmusk/status/123456789"
    assert t["like_count"] == 1
    assert t["retweet_count"] == 2
    assert t["quote_count"] == 3
    assert t["reply_count"] == 4
    assert t["author"]["username"] == "elonmusk"
    assert t["author"]["followers"] == 100
