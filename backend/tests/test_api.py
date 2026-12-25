import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    # Entering TestClient as a context manager runs FastAPI's lifespan hook,
    # which creates the database tables before API requests are made.
    with TestClient(app) as test_client:
        yield test_client


def register_and_login(client, email="citizen-test@example.com"):
    response = client.post(
        "/auth/register",
        json={
            "full_name": "Fictional Test Citizen",
            "email": email,
            "password": "TestPassword@123",
        },
    )
    assert response.status_code in (201, 409)
    login = client.post(
        "/auth/login",
        data={"username": email, "password": "TestPassword@123"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_register_login_and_profile(client):
    token = register_and_login(client)
    response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["email"] == "citizen-test@example.com"


def test_create_and_list_issue(client):
    token = register_and_login(client, "issue-test@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    created = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "Pothole near test junction",
            "description": "A fictional report for automated API testing.",
            "category": "Roads",
            "location": "Test Road, Dombivli",
        },
    )
    assert created.status_code == 201, created.text
    issue = created.json()
    assert issue["status"] == "Submitted"
    assert issue["latitude"] is None and issue["longitude"] is None
    listed = client.get("/issues", headers=headers)
    assert listed.status_code == 200
    assert any(item["id"] == issue["id"] for item in listed.json())


def test_citizen_cannot_access_admin(client):
    token = register_and_login(client, "non-admin-test@example.com")
    response = client.get(
        "/admin/issues", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 403


def test_create_issue_with_map_coordinates(client):
    token = register_and_login(client, "issue-map-test@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    response = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "Streetlight near test garden",
            "description": "A fictional report with selected map coordinates.",
            "category": "Streetlights",
            "location": "Test Garden, Dombivli",
            "latitude": "19.2183",
            "longitude": "73.0867",
        },
    )
    assert response.status_code == 201, response.text
    issue = response.json()
    assert issue["latitude"] == pytest.approx(19.2183)
    assert issue["longitude"] == pytest.approx(73.0867)


def test_issue_coordinates_must_be_valid_pair(client):
    token = register_and_login(client, "issue-map-invalid-test@example.com")
    response = client.post(
        "/issues",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "title": "Drainage issue near test garden",
            "description": "A fictional report with incomplete coordinates.",
            "category": "Drainage",
            "location": "Test Garden, Dombivli",
            "latitude": "19.2183",
        },
    )
    assert response.status_code == 422
