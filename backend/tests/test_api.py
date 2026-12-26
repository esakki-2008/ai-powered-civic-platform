from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.services.ai_engine import classify_issue, find_duplicate


test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine,
)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)

    try:
        yield test_client
    finally:
        app.dependency_overrides.clear()
        test_client.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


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


def test_ai_analysis_classifies_scores_and_detects_duplicate(client):
    token = register_and_login(client, "ai-analysis-test@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    first = client.post(
        "/issues", headers=headers,
        data={
            "title": "Large pothole near test station",
            "description": "A large pothole is damaging the road surface and may cause accidents for two-wheeler riders.",
            "category": "Other",
            "location": "Fictional Test Station, Dombivli",
        },
    )
    second = client.post(
        "/issues", headers=headers,
        data={
            "title": "Large pothole near test station",
            "description": "A large pothole is damaging the road surface and may cause accidents for two-wheeler riders.",
            "category": "Other",
            "location": "Fictional Test Station, Dombivli",
        },
    )
    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text

    analyzed = client.post(f"/ai/analyze/{second.json()['id']}", headers=headers)
    assert analyzed.status_code == 200, analyzed.text
    result = analyzed.json()
    assert result["classification"]["category"] == "Roads"
    assert 0 <= result["classification"]["confidence"] <= 1
    assert result["priority"]["level"] in {"Low", "Medium", "High"}
    assert 0 <= result["priority"]["score"] <= 100
    assert result["duplicate"]["issue_id"] == first.json()["id"]
    assert result["summary"]

    saved = client.get(f"/ai/analysis/{second.json()['id']}", headers=headers)
    assert saved.status_code == 200, saved.text
    assert saved.json()["predicted_category"] == "Roads"
    assert saved.json()["duplicate_of_id"] == first.json()["id"]


def test_keyword_assisted_classification_for_common_civic_issues():
    assert classify_issue("Large pothole", "The road surface is damaged.")["category"] == "Roads"
    assert classify_issue("No water supply", "Residents have no drinking water.")["category"] == "Water Supply"
    assert classify_issue("Garbage overflowing", "Waste collection is delayed.")["category"] == "Waste Management"
    assert classify_issue("Blocked drain", "Sewage is overflowing.")["category"] == "Drainage"
    assert classify_issue("Streetlight not working", "The road is dark at night.")["category"] == "Streetlights"
    assert classify_issue("Traffic signal failure", "Traffic congestion at junction.")["category"] == "Traffic"


def test_location_aware_duplicate_detection_uses_nearby_matching_category():
    existing = SimpleNamespace(
        id=123,
        title="Pothole on Station Road",
        description="Large pothole damaging the road surface near the station.",
        category="Roads",
        latitude=19.2160,
        longitude=73.0989,
    )
    result = find_duplicate(
        "Road pothole near station",
        "A large pothole is damaging the road surface close to the station.",
        [existing],
        latitude=19.2162,
        longitude=73.0990,
        category="Roads",
    )
    assert result["issue_id"] == 123
    assert result["match_method"] in {"text", "location_and_text"}


def test_location_aware_duplicate_detection_ignores_far_away_reports():
    existing = SimpleNamespace(
        id=124,
        title="Pothole on Station Road",
        description="Large pothole damaging the road surface near the station.",
        category="Roads",
        latitude=19.2160,
        longitude=73.0989,
    )
    result = find_duplicate(
        "Broken footpath near market",
        "Pedestrians cannot use the damaged footpath beside the market.",
        [existing],
        latitude=19.2500,
        longitude=73.1400,
        category="Roads",
    )
    assert result["issue_id"] is None


def test_bulk_ai_analysis_is_admin_only_and_skips_saved_results(client):
    from types import SimpleNamespace

    from app.routers import auth

    token = register_and_login(client, "bulk-ai-analysis-test@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    created = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "Pothole on fictional test road",
            "description": "A fictional pothole report for bulk analysis testing.",
            "category": "Roads",
            "location": "Test Road, Dombivli",
        },
    )
    assert created.status_code == 201, created.text
    issue_id = created.json()["id"]

    # Ordinary citizens must not be able to trigger batch processing.
    denied = client.post("/ai/analyze-pending", headers=headers)
    assert denied.status_code == 403

    # Override only the authenticated user dependency to exercise the admin path.
    app.dependency_overrides[auth.get_current_user] = lambda: SimpleNamespace(
        id=1, role="admin"
    )
    try:
        first_run = client.post("/ai/analyze-pending", headers=headers)
        assert first_run.status_code == 200, first_run.text
        assert first_run.json()["analyzed_count"] >= 1
        assert issue_id in first_run.json()["issue_ids"]

        saved = client.get(f"/ai/analysis/{issue_id}", headers=headers)
        assert saved.status_code == 200, saved.text
        assert saved.json()["predicted_category"] == "Roads"

        second_run = client.post("/ai/analyze-pending", headers=headers)
        assert second_run.status_code == 200, second_run.text
        assert second_run.json()["analyzed_count"] == 0
        assert second_run.json()["issue_ids"] == []
    finally:
        app.dependency_overrides.pop(auth.get_current_user, None)


def test_civic_operations_sla_hotspots_assignment_and_private_notifications(client):
    from types import SimpleNamespace

    from app.routers import auth

    citizen_token = register_and_login(client, "operations-citizen@example.com")
    citizen_headers = {"Authorization": f"Bearer {citizen_token}"}
    issue_ids = []
    for title in ("Pothole near civic test park", "Road damage near civic test park"):
        created = client.post(
            "/issues",
            headers=citizen_headers,
            data={
                "title": title,
                "description": "A fictional road issue used to validate civic operations.",
                "category": "Roads",
                "location": "Civic Test Park, Dombivli",
                "latitude": "19.2183",
                "longitude": "73.0867",
            },
        )
        assert created.status_code == 201, created.text
        issue_ids.append(created.json()["id"])
    owner_id = created.json()["reported_by"]

    # Citizens cannot access the municipal operations workspace.
    denied = client.get("/admin/operations", headers=citizen_headers)
    assert denied.status_code == 403

    app.dependency_overrides[auth.get_current_user] = lambda: SimpleNamespace(
        id=owner_id, role="admin"
    )
    try:
        overview = client.get("/admin/operations", headers=citizen_headers)
        assert overview.status_code == 200, overview.text
        payload = overview.json()
        assert any(item["issue_id"] == issue_ids[0] and item["department"] == "Not confirmed" and item["suggested_department"] == "Roads & Public Works" for item in payload["items"])
        assert any(set(spot["issue_ids"]) >= set(issue_ids) for spot in payload["hotspots"])

        assigned = client.patch(
            f"/admin/issues/{issue_ids[0]}/assignment",
            headers=citizen_headers,
            json={"department": "Roads & Public Works", "note": "Assigned for test validation"},
        )
        assert assigned.status_code == 200, assigned.text
        assert assigned.json()["department"] == "Roads & Public Works"

        status_change = client.patch(
            f"/admin/issues/{issue_ids[0]}/status",
            headers=citizen_headers,
            json={"status": "Under Review", "note": "Status update for test validation"},
        )
        assert status_change.status_code == 200, status_change.text
    finally:
        app.dependency_overrides.pop(auth.get_current_user, None)

    notifications = client.get("/notifications", headers=citizen_headers)
    assert notifications.status_code == 200, notifications.text
    matching = [item for item in notifications.json() if item["issue_id"] == issue_ids[0]]
    assert any(item["title"] == "Complaint assigned" for item in matching)
    assert any(item["title"] == "Complaint status updated" for item in matching)
    history = client.get(f"/issues/{issue_ids[0]}/history", headers=citizen_headers)
    assert history.status_code == 200, history.text
    assert any(item["new_status"] == "Under Review" for item in history.json())

    other_token = register_and_login(client, "other-operations-citizen@example.com")
    other_headers = {"Authorization": f"Bearer {other_token}"}
    forbidden_read = client.patch(
        f"/notifications/{matching[0]['id']}/read", headers=other_headers
    )
    assert forbidden_read.status_code == 404


def test_insufficient_complaint_text_is_flagged_for_manual_review():
    result = classify_issue("dfsdgdfg", "asdasdasd")
    assert result["category"] == "Other"
    assert result["confidence"] == 0.0
    assert result["method"] == "manual-review"
    assert result["manual_review"] is True


def test_road_closure_alerts_are_public_to_citizens_and_admin_managed(client):
    from datetime import datetime, timedelta, timezone
    from types import SimpleNamespace

    from app.routers import auth

    citizen_token = register_and_login(client, "road-alert-citizen@example.com")
    headers = {"Authorization": f"Bearer {citizen_token}"}
    created_issue = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "Road repair near civic test junction",
            "description": "A fictional road repair report for road alert API testing.",
            "category": "Roads",
            "location": "Civic Test Junction, Dombivli",
        },
    )
    assert created_issue.status_code == 201, created_issue.text
    owner_id = created_issue.json()["reported_by"]

    # A citizen cannot publish or close municipal road alerts.
    denied = client.post("/admin/road-closures", headers=headers, json={
        "road_name": "Test Station Road",
        "location": "Civic Test Junction, Dombivli",
        "reason": "Road repair work",
    })
    assert denied.status_code == 403

    app.dependency_overrides[auth.get_current_user] = lambda: SimpleNamespace(
        id=owner_id, role="admin"
    )
    try:
        published = client.post(
            "/admin/road-closures",
            headers=headers,
            json={
                "road_name": "Test Station Road",
                "location": "Civic Test Junction to Sample Market, Dombivli",
                "reason": "Road resurfacing and repair work",
                "detour": "Use the parallel service road",
                "expected_end": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
            },
        )
        assert published.status_code == 201, published.text
        closure_id = published.json()["id"]
    finally:
        app.dependency_overrides.pop(auth.get_current_user, None)

    # Every authenticated citizen can see the same active notice.
    visible = client.get("/road-closures", headers=headers)
    assert visible.status_code == 200, visible.text
    assert any(item["id"] == closure_id and item["detour"] == "Use the parallel service road" for item in visible.json())

    app.dependency_overrides[auth.get_current_user] = lambda: SimpleNamespace(
        id=owner_id, role="admin"
    )
    try:
        closed = client.patch(
            f"/admin/road-closures/{closure_id}/close",
            headers=headers,
        )
        assert closed.status_code == 200, closed.text
        assert closed.json()["is_active"] is False
    finally:
        app.dependency_overrides.pop(auth.get_current_user, None)

    visible_after_reopening = client.get("/road-closures", headers=headers)
    assert visible_after_reopening.status_code == 200
    assert all(item["id"] != closure_id for item in visible_after_reopening.json())


def test_operations_queue_excludes_resolved_complaints(client):
    from types import SimpleNamespace

    from app.routers import auth

    citizen_token = register_and_login(client, "resolved-queue-citizen@example.com")
    headers = {"Authorization": f"Bearer {citizen_token}"}
    created = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "Drainage repair near sample lane",
            "description": "A fictional drainage issue for operations queue testing.",
            "category": "Drainage",
            "location": "Sample Lane, Dombivli",
        },
    )
    assert created.status_code == 201, created.text
    issue_id = created.json()["id"]
    owner_id = created.json()["reported_by"]

    app.dependency_overrides[auth.get_current_user] = lambda: SimpleNamespace(
        id=owner_id, role="admin"
    )
    try:
        resolved = client.patch(
            f"/admin/issues/{issue_id}/status",
            headers=headers,
            json={"status": "Resolved", "note": "Test resolution"},
        )
        assert resolved.status_code == 200, resolved.text
        operations = client.get("/admin/operations", headers=headers)
        assert operations.status_code == 200, operations.text
        assert all(item["issue_id"] != issue_id for item in operations.json()["items"])
    finally:
        app.dependency_overrides.pop(auth.get_current_user, None)


def test_manual_review_flag_is_saved_with_ai_analysis(client):
    token = register_and_login(client, "manual-review-ai-test@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    created = client.post(
        "/issues",
        headers=headers,
        data={
            "title": "dfsdgdfg",
            "description": "asdasdasdxx",
            "category": "Other",
            "location": "Test Area, Dombivli",
        },
    )
    assert created.status_code == 201, created.text
    issue_id = created.json()["id"]
    analyzed = client.post(f"/ai/analyze/{issue_id}", headers=headers)
    assert analyzed.status_code == 200, analyzed.text
    assert analyzed.json()["classification"]["manual_review"] is True
    saved = client.get(f"/ai/analysis/{issue_id}", headers=headers)
    assert saved.status_code == 200, saved.text
    assert saved.json()["review_required"] is True
from types import SimpleNamespace


def test_duplicate_detection_matches_garbage_reports_with_different_wording():
    existing = SimpleNamespace(
        id=500,
        title="Overflowing Garbage Bin Near Dombivli Station",
        description=(
            "A public garbage bin near Dombivli railway station is overflowing. "
            "Waste is scattered around the area, causing an unpleasant smell "
            "and attracting stray animals. Please arrange waste collection."
        ),
        category="Roads",
        location="Dombivli East",
        latitude=None,
        longitude=None,
    )

    result = find_duplicate(
        "Garbage Overflow Near Dombivli Railway Station",
        (
            "The waste collection bin close to Dombivli station is full. "
            "Garbage has spilled onto the footpath, creating a foul smell "
            "and attracting stray dogs. Please clean the area."
        ),
        [existing],
        category="Roads",
        location="Dombivli East",
    )

    assert result["issue_id"] == 500
    assert result["match_method"] == "location_and_text"
    assert result["similarity"] >= 0.30
