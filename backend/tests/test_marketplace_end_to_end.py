import uuid
from unittest.mock import patch
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.rate_limit import limiter
from app.db.session import AsyncSessionLocal
from app.main import app
from app.models.user import User


@pytest.fixture(autouse=True)
def reset_limiter_and_mock_sandbox():
    limiter.reset()
    with patch("app.core.config.settings.sandbox_provider", "mock"):
        yield


async def _register_verified_account(
    client: AsyncClient, role: str, full_name: str
) -> tuple[str, str, str]:
    email = f"e2e_{role}_{uuid.uuid4().hex[:8]}@example.com"
    password = "SecurePassword123!"
    if role == "admin":
        from app.crud.user import create_user
        async with AsyncSessionLocal() as db:
            u = await create_user(
                db,
                email=email,
                password=password,
                full_name=full_name,
                phone="+923001234567",
                role="admin",
                is_verified=True,
            )
            return str(u.id), email, password

    res = await client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "full_name": full_name,
            "password": password,
            "phone_number": "+923001234567",
            "role": role,
        },
    )
    assert res.status_code == 201

    async with AsyncSessionLocal() as db:
        u = (await db.execute(select(User).where(User.email == email))).scalar_one()
        u.is_verified = True
        await db.commit()
        return str(u.id), email, password


@pytest.mark.anyio
async def test_real_developer_marketplace_workroom_chat_escrow_and_rbac():
    transport = ASGITransport(app=app)
    async with (
        AsyncClient(transport=transport, base_url="http://test") as owner_client,
        AsyncClient(transport=transport, base_url="http://test") as dev_client,
        AsyncClient(transport=transport, base_url="http://test") as other_dev_client,
        AsyncClient(transport=transport, base_url="http://test") as admin_client,
    ):
        owner_id, owner_email, owner_pw = await _register_verified_account(
            owner_client, "user", "Tariq Owner"
        )
        dev_id, dev_email, dev_pw = await _register_verified_account(
            dev_client, "developer", "Real Dev One"
        )
        other_dev_id, other_dev_email, other_dev_pw = await _register_verified_account(
            other_dev_client, "developer", "Other Dev Two"
        )
        admin_id, admin_email, admin_pw = await _register_verified_account(
            admin_client, "admin", "Platform Admin"
        )

        # Login all 4 sessions
        assert (await owner_client.post("/api/v1/auth/login", json={"email": owner_email, "password": owner_pw})).status_code == 200
        assert (await dev_client.post("/api/v1/auth/login", json={"email": dev_email, "password": dev_pw})).status_code == 200
        assert (await other_dev_client.post("/api/v1/auth/login", json={"email": other_dev_email, "password": other_dev_pw})).status_code == 200
        assert (await admin_client.post("/api/v1/auth/login", json={"email": admin_email, "password": admin_pw})).status_code == 200

        # 1. Real developers directory contains registered developers and NO non-developers
        devs_res = await owner_client.get("/api/v1/developers")
        assert devs_res.status_code == 200
        dev_list = devs_res.json()["developers"]
        dev_ids = {d["id"] for d in dev_list}
        assert dev_id in dev_ids
        assert other_dev_id in dev_ids
        assert owner_id not in dev_ids
        assert admin_id not in dev_ids
        assert all(d["role"] == "developer" for d in dev_list)

        # 2. Owner updates subscription plan & creates project + v1
        plans_res = await owner_client.get("/api/v1/plans")
        assert plans_res.status_code == 200
        assert len(plans_res.json()["plans"]) >= 3

        chk = await owner_client.post("/api/v1/subscriptions/checkout", json={"plan_id": "pro_tier"})
        assert chk.status_code == 200
        assert chk.json()["subscription"]["plan_id"] == "pro_tier"

        proj_res = await owner_client.post(
            "/api/v1/projects",
            json={"name": "Peshawar Rugs", "description": "Handwoven carpet storefront"},
        )
        assert proj_res.status_code == 201
        pid = proj_res.json()["project"]["id"]

        inv = await owner_client.post(
            f"/api/v1/projects/{pid}/graph/invoke",
            json={"user_prompt": "Build an online rug shop in Peshawar"},
        )
        assert inv.status_code == 200
        await owner_client.post(
            f"/api/v1/projects/{pid}/graph/clarify/answer",
            json={"answers": {"q1": "You Decide (Recommended)"}},
        )
        resumed = await owner_client.post(
            f"/api/v1/projects/{pid}/graph/resume",
            json={"thread_id": f"proj_{pid}", "confirmed": True},
        )
        assert resumed.status_code == 200
        vid = resumed.json()["state"]["version_id"]

        # 3. Owner creates pending ticket, sends chat message, then assigns dev_id from workroom
        dep_res = await owner_client.post(
            "/api/v1/deployments",
            json={
                "project_id": pid,
                "version_id": vid,
                "developer_id": None,
                "target_domain": "peshawarrugs.pk",
                "hosting_provider": "Cloudflare Pages",
                "notes": "Please bind SSL and custom domain.",
            },
        )
        assert dep_res.status_code == 201
        assert dep_res.json()["deployment"]["status"] == "pending_assignment"
        dep_id = dep_res.json()["deployment"]["id"]

        msg_res = await owner_client.post(
            f"/api/v1/deployments/{dep_id}/messages",
            json={"text": "Hi! Can you deploy v1 with Cloudflare SSL today?"},
        )
        assert msg_res.status_code == 201

        # Owner assigns real developer directly inside workroom; other developers cannot assign
        forbid_assign = await other_dev_client.post(
            f"/api/v1/deployments/{dep_id}/assign",
            json={"developer_id": other_dev_id},
        )
        assert forbid_assign.status_code == 403

        assign_res = await owner_client.post(
            f"/api/v1/deployments/{dep_id}/assign",
            json={"developer_id": dev_id},
        )
        assert assign_res.status_code == 200
        assert assign_res.json()["deployment"]["status"] == "assigned"
        assert assign_res.json()["deployment"]["assigned_developer_id"] == dev_id

        # 4. Real developer sees ticket, earlier workroom chat, AND full project workflow/files
        dev_tickets = (await dev_client.get("/api/v1/deployments")).json()["deployments"]
        assert any(t["id"] == dep_id for t in dev_tickets)

        workroom = (await dev_client.get(f"/api/v1/deployments/{dep_id}")).json()["deployment"]
        assert any("Cloudflare SSL today" in m["text"] for m in workroom["workroom_messages"])

        dev_proj = await dev_client.get(f"/api/v1/projects/{pid}")
        assert dev_proj.status_code == 200
        assert len(dev_proj.json()["project"]["messages"]) >= 1
        assert len(dev_proj.json()["project"]["versions"]) >= 1

        # Unassigned other developer is strictly blocked (RBAC isolation)
        assert (await other_dev_client.get(f"/api/v1/deployments/{dep_id}")).status_code == 403
        assert (await other_dev_client.get(f"/api/v1/projects/{pid}")).status_code == 403

        # 5. Developer replies & submits quote -> Owner pays escrow -> Dev posts live URL -> Owner confirms live
        await dev_client.post(
            f"/api/v1/deployments/{dep_id}/messages",
            json={"text": "Yes, starting Cloudflare Pages setup right now!"},
        )
        quote_res = await dev_client.post(
            f"/api/v1/deployments/{dep_id}/quotes",
            json={"amount_cents": 5000, "deliverables": "DNS + SSL + Production deploy", "estimated_hours": 3},
        )
        assert quote_res.status_code == 201
        quote_id = quote_res.json()["deployment"]["quotes"][-1]["id"]

        accept_res = await owner_client.post(
            f"/api/v1/deployments/{dep_id}/quotes/{quote_id}/accept",
            json={"gateway_method": "Safepay Card"},
        )
        assert accept_res.status_code == 200
        assert accept_res.json()["deployment"]["status"] == "in_progress"
        payment_id = accept_res.json()["deployment"]["payment"]["id"]

        live_res = await dev_client.post(
            f"/api/v1/deployments/{dep_id}/live-url",
            json={"live_url": "https://peshawarrugs.pk"},
        )
        assert live_res.status_code == 200

        conf_res = await owner_client.post(f"/api/v1/deployments/{dep_id}/confirm-live")
        assert conf_res.status_code == 200
        assert conf_res.json()["deployment"]["status"] == "live_confirmed"

        # 6. Double-entry ledger invariant check & developer payout balance
        ledger_res = await admin_client.get("/api/v1/ledger")
        assert ledger_res.status_code == 200
        entries = [e for e in ledger_res.json()["ledger_entries"] if e["payment_id"] == payment_id]
        assert len(entries) == 5
        assert sum(e["debit_cents"] for e in entries) == sum(e["credit_cents"] for e in entries) == 10000

        dev_ledger = await dev_client.get("/api/v1/ledger")
        assert dev_ledger.status_code == 200
        assert any(po["total_cents"] == 4000 for po in dev_ledger.json()["payouts"])

        # 7. Admin overview returns real DB data
        admin_res = await admin_client.get("/api/v1/admin/overview")
        assert admin_res.status_code == 200
        assert any(u["email"] == dev_email for u in admin_res.json()["users"])
