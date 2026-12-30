from fastapi.testclient import TestClient

from app.main import create_app
from app.full_body.routes import KEYS


def result():
    side = {"leftKnee", "rightKnee", "leftFootPitch", "rightFootPitch"}
    return {
        "version": "posterys-full-body-2d/0.1.0",
        "view": "front",
        "timestampMs": 100,
        "status": "AVAILABLE",
        "measurements": [
            {"key": key, "value": None if key in side else 10.0, "unit": "deg",
             "available": key not in side, "reason": "SIDE_VIEW_REQUIRED" if key in side else None}
            for key in sorted(KEYS)
        ],
    }


def test_result_round_trip_without_storage():
    response = TestClient(create_app()).post("/api/v1/assessments/full-body/validate", json=result())
    assert response.status_code == 200
    assert response.json() == result()


def test_rejects_inconsistent_availability_and_duplicate_keys():
    client = TestClient(create_app())
    payload = result()
    payload["measurements"][0]["available"] = True
    payload["measurements"][0]["value"] = None
    assert client.post("/api/v1/assessments/full-body/validate", json=payload).status_code == 422
    payload = result()
    payload["measurements"][0] = payload["measurements"][1]
    assert client.post("/api/v1/assessments/full-body/validate", json=payload).status_code == 422


def test_rejects_raw_landmarks_and_wrong_view():
    client = TestClient(create_app())
    payload = result()
    payload["landmarks"] = []
    assert client.post("/api/v1/assessments/full-body/validate", json=payload).status_code == 422
    payload = result()
    payload["view"] = "side"
    assert client.post("/api/v1/assessments/full-body/validate", json=payload).status_code == 422
