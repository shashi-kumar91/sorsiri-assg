from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from pydantic_ai import Agent
from pydantic_ai.ui import StateDeps

from backend.app import main


def test_health_does_not_expose_provider_credentials(monkeypatch):
    monkeypatch.setattr(main, "model_name", "google-gla:gemini-2.5-flash")
    monkeypatch.setenv("GEMINI_API_KEY", "test-secret")

    response = TestClient(main.app).get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "agentConfigured": True,
        "model": "google-gla:gemini-2.5-flash",
    }
    assert "test-secret" not in response.text


def test_agent_endpoint_explains_missing_provider_key(monkeypatch):
    monkeypatch.setattr(main, "model_name", "openai:gpt-4o-mini")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)

    response = TestClient(main.app).post("/ag-ui", json={})

    assert response.status_code == 503
    assert "No API key is configured" in response.json()["detail"]


def test_ag_ui_route_dispatches_with_shared_state(monkeypatch):
    monkeypatch.setattr(main, "model_name", "openai:gpt-4o-mini")
    monkeypatch.setenv("OPENAI_API_KEY", "test-secret")
    monkeypatch.setattr(main, "agent", Agent("test", deps_type=StateDeps[main.SharedState]))
    payload = {
        "threadId": "thread-test",
        "runId": "run-test",
        "messages": [{"id": "m1", "role": "user", "content": "Draft a launch note"}],
        "state": {
            "brand": {"mode": "global", "name": "Sorsiri", "wordsUse": ["brand memory"], "wordsAvoid": ["generic"]},
            "workspace": {"topic": "Launch", "tone": "Professional", "outputFormat": "linkedin", "market": "Global", "draft": None},
        },
        "tools": [],
        "context": [],
    }
    response = TestClient(main.app).post("/ag-ui", json=payload)
    assert response.status_code == 200
    assert "RUN_STARTED" in response.text
    assert "RUN_FINISHED" in response.text


def test_request_size_limit_rejects_oversized_body():
    test_app = FastAPI()
    test_app.add_middleware(main.RequestSizeLimitMiddleware, max_bytes=8)

    @test_app.post("/")
    async def read_body(request: Request):
        return {"body": (await request.body()).decode()}

    response = TestClient(test_app).post("/", content=b"123456789")
    assert response.status_code == 413
