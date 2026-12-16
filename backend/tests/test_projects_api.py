import uuid
import pytest
from httpx import ASGITransport, AsyncClient
from unittest.mock import patch

from app.core.rate_limit import limiter
from app.db.session import AsyncSessionLocal
from app.main import app
from app.models.user import User


@pytest.fixture(autouse=True)
def reset_rate_limiter_and_mock_sandbox():
    limiter.reset()
    with patch("app.core.config.settings.sandbox_provider", "mock"):
        yield


async def _create_and_login_user(client: AsyncClient, role: str = "user") -> tuple[str, str]:
    email = f"proj_{role}_{uuid.uuid4().hex[:8]}@example.com"
    password = "SecurePassword123!"
    res = await client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "full_name": f"Test {role.title()}",
            "password": password,
            "phone_number": "+923001234567",
            "role": role,
        },
    )
    assert res.status_code == 201

    async with AsyncSessionLocal() as db:
        from sqlalchemy import select
        u = (await db.execute(select(User).where(User.email == email))).scalar_one()
        u.is_verified = True
        await db.commit()
        uid = str(u.id)

    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200
    return uid, email


@pytest.mark.anyio
async def test_projects_crud_graph_persistence_and_rollback():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        _, _ = await _create_and_login_user(client, role="user")

        # 1. Sessions endpoint lists current session
        sess_res = await client.get("/api/v1/auth/sessions")
        assert sess_res.status_code == 200
        assert len(sess_res.json()["sessions"]) >= 1

        # 2. Create project
        create_res = await client.post(
            "/api/v1/projects",
            json={
                "name": "Karachi Leather Shop",
                "description": "Handcrafted leather bags with PKR pricing.",
                "stack_profile": "vite-react-tailwind",
            },
        )
        assert create_res.status_code == 201
        project = create_res.json()["project"]
        pid = project["id"]
        assert project["current_version"] == 0

        # 3. Invoke LangGraph + Clarify + Resume -> persists v1 + files to Postgres
        inv = await client.post(
            f"/api/v1/projects/{pid}/graph/invoke",
            json={"user_prompt": "Build an online leather bag store in Karachi"},
        )
        assert inv.status_code == 200
        state1 = inv.json()["state"]
        assert len(state1.get("clarification_questions", [])) >= 1

        ans = await client.post(
            f"/api/v1/projects/{pid}/graph/clarify/answer",
            json={"answers": {"q1": "You Decide (Recommended)"}},
        )
        assert ans.status_code == 200

        resumed = await client.post(
            f"/api/v1/projects/{pid}/graph/resume",
            json={"thread_id": f"proj_{pid}", "confirmed": True},
        )
        assert resumed.status_code == 200
        final_state = resumed.json()["state"]
        assert final_state["version_n"] == 1

        # 4. Small edit creates v2
        edit_res = await client.post(
            f"/api/v1/projects/{pid}/graph/invoke",
            json={"user_prompt": "Change the hero button color to royal blue", "thread_id": f"proj_{pid}_edit1"},
        )
        assert edit_res.status_code == 200
        assert edit_res.json()["state"]["version_n"] == 2

        # 5. Rollback to v1 creates v3
        rb_res = await client.post(f"/api/v1/projects/{pid}/versions/1/rollback")
        assert rb_res.status_code == 200
        rb_proj = rb_res.json()["project"]
        assert rb_proj["current_version"] == 3
        assert len(rb_proj["versions"]) == 3

        # 6. Deploy intent in chat returns real developers
        dep_chat = await client.post(
            f"/api/v1/projects/{pid}/graph/invoke",
            json={"user_prompt": "Deploy this website now", "thread_id": f"proj_{pid}_dep"},
        )
        assert dep_chat.status_code == 200
        assert dep_chat.json()["state"]["intent"] == "DEPLOY_REQUEST"
        assert "deploy_options" in dep_chat.json()["state"]
