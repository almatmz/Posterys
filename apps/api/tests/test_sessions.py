from datetime import datetime
import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app

SCHEMA = json.loads(
    (Path(__file__).resolve().parents[3] / "contracts/posterys.schema.json").read_text()
)
CREATE = {"mode": "seated", "pipelineVersion": "mediapipe-test"}
FINISH = {"assessedMs": 1200, "unknownMs": 300, "deviationCount": 1}


def test_session_lifecycle_and_contract():
    with TestClient(create_app()) as client:
        response = client.post("/sessions", json=CREATE)
        assert response.status_code == 201
        created = response.json()
        assert set(created) == set(SCHEMA["definitions"]["sessionSummary"]["required"])
        assert created["schemaVersion"] == "0.1.0-draft"
        assert created["endedAt"] is None
        assert datetime.fromisoformat(created["startedAt"].replace("Z", "+00:00")).tzinfo
        session_id = created["sessionId"]
        assert client.get(f"/sessions/{session_id}").json() == created

        response = client.post(f"/sessions/{session_id}/finish", json=FINISH)
        assert response.status_code == 200
        finished = response.json()
        assert finished["endedAt"] is not None
        assert all(finished[key] == value for key, value in FINISH.items())
        assert client.get(f"/sessions/{session_id}").json() == finished
        assert client.post(f"/sessions/{session_id}/finish", json=FINISH).json() == finished
        conflict = client.post(
            f"/sessions/{session_id}/finish", json={**FINISH, "deviationCount": 2}
        )
        assert conflict.status_code == 409
        assert conflict.json()["code"] == "CONFLICT"


def test_invalid_requests_and_unknown_sessions():
    with TestClient(create_app()) as client:
        for payload in ({}, {**CREATE, "frame": "forbidden"}, {**CREATE, "mode": "side"}):
            response = client.post("/sessions", json=payload)
            assert response.status_code == 422
            assert response.json()["code"] == "VALIDATION_ERROR"
        assert client.get("/sessions/missing").status_code == 404
        assert client.post("/sessions/missing/finish", json=FINISH).status_code == 404
        session_id = client.post("/sessions", json=CREATE).json()["sessionId"]
        for payload in ({**FINISH, "assessedMs": -1}, {**FINISH, "deviationCount": 1.5}):
            assert client.post(f"/sessions/{session_id}/finish", json=payload).status_code == 422
        assert client.get(f"/sessions/{session_id}").json()["endedAt"] is None


def test_create_retries_reuse_the_session_and_reject_changed_settings():
    request = {**CREATE, "clientRequestId": "browser-session-1"}
    with TestClient(create_app()) as client:
        first = client.post("/sessions", json=request)
        assert first.status_code == 201
        assert client.post("/sessions", json=request).json() == first.json()
        for changed in ({"mode": "full_body"}, {"pipelineVersion": "different"}):
            conflict = client.post("/sessions", json={**request, **changed})
            assert conflict.status_code == 409
            assert conflict.json()["code"] == "CONFLICT"
        session_id = first.json()["sessionId"]
        finished = client.post(f"/sessions/{session_id}/finish", json=FINISH).json()
        assert client.post("/sessions", json=request).json() == finished
        assert client.post("/sessions", json={**request, "clientRequestId": "new"}).json()["sessionId"] != session_id


def test_create_without_a_request_id_remains_independent():
    with TestClient(create_app()) as client:
        first = client.post("/sessions", json=CREATE).json()
        second = client.post("/sessions", json=CREATE).json()
        assert first["sessionId"] != second["sessionId"]
        for request_id in ("", "a" * 129, 12):
            assert client.post("/sessions", json={**CREATE, "clientRequestId": request_id}).status_code == 422


def test_session_settings_are_validated_and_frozen_after_finish():
    with TestClient(create_app()) as client:
        session_id = client.post("/sessions", json=CREATE).json()["sessionId"]
        url = f"/sessions/{session_id}/settings"
        assert client.get(url).json() == {"sensitivity": "normal"}
        assert client.put(url, json={"sensitivity": "high"}).json() == {"sensitivity": "high"}
        assert client.get(url).json() == {"sensitivity": "high"}
        assert client.put(url, json={"sensitivity": "invalid"}).status_code == 422
        assert client.put(url, json={"sensitivity": "low", "frame": "forbidden"}).status_code == 422
        assert client.get("/sessions/missing/settings").status_code == 404
        assert client.put("/sessions/missing/settings", json={"sensitivity": "low"}).status_code == 404
        client.post(f"/sessions/{session_id}/finish", json=FINISH)
        assert client.put(url, json={"sensitivity": "low"}).status_code == 409
        assert client.get(url).json() == {"sensitivity": "high"}


def test_settings_cors_preflight():
    with TestClient(create_app()) as client:
        response = client.options(
            "/sessions/example/settings",
            headers={"Origin": "http://127.0.0.1:5173", "Access-Control-Request-Method": "PUT",
                     "Access-Control-Request-Headers": "content-type"},
        )
        assert response.status_code == 200
