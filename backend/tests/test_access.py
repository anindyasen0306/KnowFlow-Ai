"""No provider traffic. Exercise real HTTP routes with signed test JWTs."""

import time
import uuid
from types import SimpleNamespace
import jwt
import pytest
import fitz
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool
from app import main

KEY = Ed25519PrivateKey.generate()
HOST = "https://test.invalid"


def auth(user, **changes):
    payload = dict(
        sub=user, exp=int(time.time()) + 300, iss=HOST, aud=HOST, emailVerified=True
    )
    payload.update(changes)
    return {
        "Authorization": "Bearer "
        + jwt.encode(payload, KEY, algorithm="EdDSA", headers={"kid": "test"})
    }


@pytest.fixture
def client(monkeypatch):
    keys = SimpleNamespace(
        get_signing_key_from_jwt=lambda token: SimpleNamespace(key=KEY.public_key())
    )
    monkeypatch.setattr(main, "auth_config", lambda: (keys, HOST, HOST))
    monkeypatch.setenv("DEV_MODE", "true")
    monkeypatch.setenv("GROQ_API_KEY", "unused")
    db = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    with db.begin() as conn:
        for query in [
            "CREATE TABLE documents(id text primary key,owner text,name text,pages int,created_at text)",
            "CREATE TABLE document_files(document_id text,pdf blob)",
            "CREATE TABLE chunks(id integer primary key,document_id text,page int,content text,embedding text)",
            "CREATE TABLE conversations(id text primary key,owner text,title text,created_at text)",
            "CREATE TABLE messages(id integer primary key,conversation_id text,role text,content text,sources text,retrieval_ms int)",
        ]:
            conn.execute(text(query))
    monkeypatch.setattr(main, "engine", lambda: db)
    monkeypatch.setattr(
        main,
        "embedder",
        lambda: SimpleNamespace(
            encode=lambda x, **kw: (
                [[1.0] * 384 for _ in x] if isinstance(x, list) else [1.0] * 384
            )
        ),
    )
    with TestClient(main.app) as c:
        yield c, db
    db.dispose()


@pytest.mark.parametrize("path", ["/documents", "/conversations"])
def test_unauthenticated(client, path):
    c, _ = client
    assert c.get(path).status_code == 401
    assert c.get(path, headers={"Authorization": "Bearer invalid"}).status_code == 401


@pytest.mark.parametrize(
    "change,status",
    [
        ({"iss": "elsewhere"}, 401),
        ({"aud": "different"}, 401),
        ({"exp": 1}, 401),
        ({"emailVerified": False}, 403),
        ({"banned": True}, 403),
    ],
)
def test_claims(client, change, status):
    assert (
        client[0].get("/documents", headers=auth("a", **change)).status_code == status
    )


def test_document_scope(client):
    c, db = client
    with fitz.open() as doc:
        doc.new_page().insert_text((40, 60), "Workspace A test document")
        pdf = doc.tobytes()
    resp = c.post(
        "/documents",
        files={"file": ("a.pdf", pdf, "application/pdf")},
        headers=auth("a"),
    )
    assert resp.status_code == 200
    path = "/documents/" + resp.json()["id"]
    assert c.get(path + "/file", headers=auth("b")).status_code == 404
    assert c.delete(path, headers=auth("b")).status_code == 404
    assert c.get("/documents", headers=auth("b")).json() == []
    assert c.get(path + "/file", headers=auth("a")).content == pdf
    assert c.delete(path, headers=auth("a")).status_code == 200


def test_conversation_scope(client):
    c, db = client
    cid = str(uuid.uuid4())
    with db.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO conversations(id,owner,title) VALUES (:cid,'a','Private')"
            ),
            dict(cid=cid),
        )
        conn.execute(
            text(
                "INSERT INTO messages(conversation_id,role,content) VALUES (:cid,'user','Sample')"
            ),
            dict(cid=cid),
        )
    assert c.get("/conversations", headers=auth("b")).json() == []
    assert c.get("/conversations/" + cid, headers=auth("b")).status_code == 404
    assert (
        c.post(
            "/chat",
            headers=auth("b"),
            json={"question": "test", "conversation_id": cid},
        ).status_code
        == 404
    )
    assert (
        c.get("/conversations/" + cid, headers=auth("a")).json()[0]["content"]
        == "Sample"
    )


def test_retrieval_scope(client, monkeypatch):
    # Substitute only PostgreSQL distance syntax. Keep production owner join.
    _, db = client
    with db.begin() as c:
        for uid in ("a", "b"):
            c.execute(
                text("INSERT INTO documents(id,owner,name) VALUES (:u,:u,:u)"),
                dict(u=uid),
            )
            c.execute(
                text("INSERT INTO chunks(document_id,page,content) VALUES (:u,1,:u)"),
                dict(u=uid),
            )
    monkeypatch.setattr(
        main,
        "text",
        lambda sql: text(sql.replace("c.embedding <=> CAST(:v AS vector)", "0.2")),
    )
    for strategy in ["hybrid", "keyword", "vector"]:
        for uid in ("a", "b"):
            hits, _ = main.retrieve(
                main.Question(question=uid, rerank=False, strategy=strategy), uid
            )
            assert [r["content"] for r in hits] == [uid]


def test_chat_stream(client, monkeypatch):
    from contextlib import contextmanager
    import json

    c, db = client

    @contextmanager
    def fake_stream(*args, **kwargs):
        assert "A sample" in kwargs["json"]["messages"][-1]["content"]
        yield SimpleNamespace(
            raise_for_status=lambda: None,
            iter_lines=lambda: iter(
                [
                    'data: {"choices":[{"delta":{"content":"Example [1]"}}]}',
                    "data: [DONE]",
                ]
            ),
        )

    monkeypatch.setattr(main.httpx, "stream", fake_stream)
    monkeypatch.setattr(
        main,
        "retrieve",
        lambda q, u: (
            [
                {
                    "content": "A sample",
                    "document_id": "demo",
                    "page": 1,
                    "name": "Example",
                    "similarity": 0.8,
                }
            ],
            10,
        ),
    )
    # SQLite has no jsonb type.
    monkeypatch.setattr(
        main, "text", lambda sql: text(sql.replace("CAST(:s AS jsonb)", ":s"))
    )
    response = c.post("/chat", headers=auth("a"), json={"question": "Demo?"})
    events = [
        json.loads(x[6:]) for x in response.text.splitlines() if x.startswith("data: ")
    ]
    assert [e["type"] for e in events] == ["sources", "token", "done"]
    cid = events[0]["conversation_id"]
    assert (
        c.get("/conversations/" + cid, headers=auth("a")).json()[1]["content"]
        == "Example [1]"
    )
    assert c.get("/conversations/" + cid, headers=auth("b")).status_code == 404


def test_wrong_key(client):
    fake = jwt.encode(
        dict(
            sub="a", iss=HOST, aud=HOST, exp=int(time.time()) + 60, emailVerified=True
        ),
        Ed25519PrivateKey.generate(),
        algorithm="EdDSA",
        headers={"kid": "test"},
    )
    assert (
        client[0]
        .get("/documents", headers={"Authorization": "Bearer " + fake})
        .status_code
        == 401
    )
