from fastapi.testclient import TestClient

from app.main import create_app


def test_health_is_predictable_without_database_or_camera():
    with TestClient(create_app()) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "posterys-api",
        "version": "0.1.0",
        "contractVersion": "0.1.0-draft",
    }


def test_camera_upload_is_not_a_live_api():
    with TestClient(create_app()) as client:
        response = client.post("/health", json={"frame": "must-not-be-accepted"})
    assert response.status_code == 405
    assert response.json()["code"] == "METHOD_NOT_ALLOWED"
    assert response.json()["details"] == {}


def test_unknown_routes_use_shared_error_shape():
    with TestClient(create_app()) as client:
        response = client.get("/missing-route")
    assert response.status_code == 404
    assert response.json() == {"code": "NOT_FOUND", "message": "Not Found", "details": {}}


def test_cors_only_allows_explicit_client_origins():
    with TestClient(create_app()) as client:
        for origin in ("http://127.0.0.1:5173", "posterys://app"):
            response = client.get("/health", headers={"Origin": origin})
            assert response.headers["access-control-allow-origin"] == origin
        response = client.get("/health", headers={"Origin": "https://untrusted.example"})
        assert "access-control-allow-origin" not in response.headers


def test_cors_can_be_configured_for_another_local_port(monkeypatch):
    monkeypatch.setenv("POSTERYS_ALLOWED_ORIGINS", "http://127.0.0.1:9000")
    with TestClient(create_app()) as client:
        response = client.get("/health", headers={"Origin": "http://127.0.0.1:9000"})
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:9000"
